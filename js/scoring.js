// Scoring used in local demo mode (mirrors public.submit_attempt in the database),
// plus key-point coverage checks and the personalised improvement report.
import { round, pct, words } from './util.js';

export function scoreAttempt(attempt, questions, responses, solutions) {
  const pen = attempt.config?.negative ?? 0.25;
  const byId = Object.fromEntries(questions.map((q) => [q.id, q]));
  const r = { correct: 0, wrong: 0, skipped: 0, descriptive: 0, negative: pen, perQuestion: [], sections: {} };
  let score = 0, max = 0;
  for (const id of attempt.question_ids) {
    const q = byId[id]; if (!q) continue;
    const res = responses[id] || {};
    const sec = (r.sections[q.paper] ||= { score: 0, max: 0, correct: 0, wrong: 0, skipped: 0 });
    let outcome, earned = 0;
    if (q.kind === 'mcq') {
      max += +q.marks; sec.max += +q.marks;
      if (res.answer == null) { outcome = 'skipped'; r.skipped++; sec.skipped++; }
      else if (res.answer === solutions[id]?.answer) { outcome = 'correct'; earned = +q.marks; r.correct++; sec.correct++; }
      else { outcome = 'wrong'; earned = -pen * q.marks; r.wrong++; sec.wrong++; }
      score += earned; sec.score += earned;
    } else {
      outcome = (res.text_answer || '').trim() ? 'written' : 'skipped';
      if (outcome === 'written') r.descriptive++;
    }
    r.perQuestion.push({ id, outcome, earned, marks: +q.marks, topic: q.topic, paper: q.paper, time: res.time_spent || 0, words: res.word_count || 0 });
  }
  return { score: round(score, 2), max_score: max, result: r };
}

/** Offline key-point coverage: which expected points have at least one keyword in the answer. */
export function coverage(answer, keyPoints = []) {
  const text = ' ' + String(answer || '').toLowerCase().replace(/\s+/g, ' ') + ' ';
  const items = keyPoints.map((k) => ({ point: k.point, hit: (k.keywords || []).some((w) => w && text.includes(String(w).toLowerCase())) }));
  const scorable = keyPoints.filter((k) => (k.keywords || []).length).length;
  return { items, covered: items.filter((i) => i.hit).length, total: scorable };
}

/** Rule-based personalised report for one submitted attempt, using history for context. */
export function improvementReport(attempt, questions, history = []) {
  const out = [];
  const r = attempt.result; if (!r) return out;
  const pq = r.perQuestion || [];
  const mcq = pq.filter((x) => x.outcome !== 'written' && questions.find((q) => q.id === x.id)?.kind === 'mcq');
  const attempted = r.correct + r.wrong;
  if (mcq.length) {
    const acc = pct(r.correct, attempted);
    const lost = round(r.wrong * (r.negative ?? 0.25) * (mcq.reduce((s, x) => s + x.marks, 0) / Math.max(1, mcq.length)), 2);
    if (attempted && acc < 65) out.push({ kind: 'warn', text: `Accuracy was ${acc}% on attempted questions. Negative marking cost about ${lost} marks — attempt only where you can eliminate at least two options.` });
    else if (attempted) out.push({ kind: 'good', text: `Accuracy of ${acc}% on attempted questions is ${acc >= 80 ? 'strong' : 'reasonable'}.` });
    if (r.skipped > mcq.length * 0.3) out.push({ kind: 'warn', text: `${r.skipped} of ${mcq.length} questions were left unattempted. Revise the topics below to convert skips into marks.` });
    const t = mcq.filter((x) => x.time).map((x) => x.time);
    if (t.length) {
      const avg = t.reduce((a, b) => a + b, 0) / t.length;
      const slow = mcq.filter((x) => x.time > avg * 2.2).length;
      out.push({ kind: avg > 75 ? 'warn' : 'info', text: `Average time per objective question: ${round(avg)}s (target about 60s for 30 questions in 30 minutes).${slow ? ` ${slow} question(s) took more than twice the average — move on and return later.` : ''}` });
    }
    const topics = {};
    for (const x of mcq) { const tp = (topics[x.topic] ||= { c: 0, n: 0 }); tp.n++; if (x.outcome === 'correct') tp.c++; }
    const weak = Object.entries(topics).filter(([, v]) => v.n >= 1 && v.c / v.n < 0.5).map(([k]) => k);
    const strong = Object.entries(topics).filter(([, v]) => v.n >= 2 && v.c / v.n >= 0.8).map(([k]) => k);
    if (weak.length) out.push({ kind: 'warn', text: `Weak topics in this test: ${weak.join(', ')}. Use Question bank → "Attempt my incorrect questions" to revise them.` });
    if (strong.length) out.push({ kind: 'good', text: `Strong topics: ${strong.join(', ')}.` });
  }
  const desc = pq.filter((x) => x.outcome === 'written' || questions.find((q) => q.id === x.id)?.kind === 'descriptive');
  if (desc.length) {
    const required = attempt.config?.attemptRequired;
    const written = desc.filter((x) => x.outcome === 'written');
    if (required && written.length < required) out.push({ kind: 'warn', text: `You answered ${written.length} of the ${required} descriptive questions required. Unanswered questions score zero — budget time so every required question gets an answer.` });
    if (required && written.length > required) out.push({ kind: 'warn', text: `You answered ${written.length} questions; in the exam only the first ${required} answered are evaluated.` });
    for (const x of written) {
      const q = questions.find((qq) => qq.id === x.id);
      if (q?.word_limit && x.words < q.word_limit * 0.6) out.push({ kind: 'info', text: `"${q.stem.slice(0, 60)}…" — ${x.words} words against a suggested ${q.word_limit}. Short answers usually miss analysis and examples.` });
      if (q?.word_limit && x.words > q.word_limit * 1.3) out.push({ kind: 'info', text: `"${q.stem.slice(0, 60)}…" — ${x.words} words, well over the suggested ${q.word_limit}. Over-long answers cost time for other questions.` });
    }
  }
  const prev = history.filter((a) => a.id !== attempt.id && a.status === 'submitted' && a.kind === attempt.kind && a.paper === attempt.paper && a.max_score > 0);
  if (prev.length && attempt.max_score > 0) {
    const last = prev[0];
    const d = round(pct(attempt.score, attempt.max_score) - pct(last.score, last.max_score), 1);
    out.push({ kind: d >= 0 ? 'good' : 'warn', text: `Compared with your previous ${attempt.paper || ''} attempt, your score changed by ${d >= 0 ? '+' : ''}${d} percentage points.` });
  }
  return out;
}

export const wc = words;
