import { api, state } from '../api/index.js';
import { h, round, pct, dur, dateStr, paperName, barRows, toast, confirmBox, words } from '../util.js';
import { improvementReport } from '../scoring.js';
import { MODES } from '../pattern.js';
import { launch } from './exam.js';
import { evaluationPanel, coverageBox } from './evaluation.js';
import { getSession, continueSession } from '../session.js';
import { go } from '../app.js';

export async function resultView(main, [id]) {
  const a = await api.attempt(id);
  if (!a) { main.replaceChildren(h('div', { class: 'card' }, 'Attempt not found.')); return; }
  if (a.status !== 'submitted') { go('#/exam/' + id); return; }
  const [rows, sol, evals, history] = await Promise.all([api.responses(id), api.review(id), api.evaluations(), api.attempts()]);
  const resp = Object.fromEntries(rows.map((r) => [r.question_id, r]));
  const qs = a.question_ids.map((q) => state.qById[q]).filter(Boolean);
  const r = a.result || {};
  const mcq = qs.filter((q) => q.kind === 'mcq'), desc = qs.filter((q) => q.kind === 'descriptive');
  const tabs = +(localStorage.getItem('rbisim.tabs.' + id) || 0);

  // latest evaluation per question for this attempt
  const evFor = (qid) => evals.find((e) => e.question_id === qid && e.attempt_id === id) || null;
  const required = a.config?.attemptRequired || desc.length;
  const counted = desc.filter((q) => (resp[q.id]?.text_answer || '').trim()).slice(0, required);
  const descMax = desc.length ? (a.config?.sections ? a.config.sections.reduce((s, x) => s + (x.marks || 0) * x.choose, 0) : counted.reduce((s, q) => s + +q.marks, 0)) : 0;
  const descEval = counted.map(evFor).filter(Boolean);
  const descEst = descEval.reduce((s, e) => s + +e.est_marks, 0);

  // ---- session banner ----
  const sess = a.config?.session && getSession(a.config.session.id);
  let banner = null;
  if (sess) {
    const next = sess.parts.findIndex((p) => !p.attemptId);
    banner = next >= 0
      ? h('div', { class: 'notice info no-print' }, h('b', {}, `${sess.title}: `), `part ${a.config.session.index + 1} of ${sess.parts.length} submitted. Next: ${sess.parts[next].label}. `,
        h('button', { class: 'btn sm primary', onclick: () => continueSession(sess.id).catch((e) => toast(e.message, 'err')) }, 'Continue to next part'))
      : await sessionSummary(sess, evals);
  }

  // ---- hero ----
  const hero = h('div', { class: 'card score-hero' },
    h('div', {}, mcq.length ? h('div', { class: 'score-big' }, round(a.score, 2), h('small', {}, ` / ${a.max_score}`)) : h('div', { class: 'score-big' }, `${counted.length}`, h('small', {}, ` / ${required} answered`)),
      h('div', { class: 'muted small' }, mcq.length ? `Objective score · ${pct(a.score, a.max_score, 1)}%` : 'Descriptive answers')),
    h('div', {},
      h('h1', {}, a.title),
      h('p', { class: 'muted' }, `${paperName(a.paper)} · ${MODES[a.mode]?.label} · ${dateStr(a.started_at)} · time used ${dur((Date.parse(a.submitted_at) - Date.parse(a.started_at)) / 1000)}`),
      h('div', { class: 'row' },
        mcq.length ? [h('span', { class: 'tag ok' }, `${r.correct} correct`), h('span', { class: 'tag bad' }, `${r.wrong} wrong`), h('span', { class: 'tag grey' }, `${r.skipped} not attempted`),
          h('span', { class: 'tag grey' }, `negative marks: −${round(mcq.filter((q) => r.perQuestion?.find((x) => x.id === q.id)?.outcome === 'wrong').reduce((s, q) => s + (r.negative ?? 0.25) * q.marks, 0), 2)}`)] : null,
        desc.length ? h('span', { class: 'tag ai' }, descEval.length ? `Descriptive estimate: ${round(descEst, 1)} / ${descMax} (${descEval.length} of ${counted.length} evaluated by AI)` : 'Descriptive answers not evaluated yet') : null,
        tabs ? h('span', { class: 'tag bad' }, `Left the exam window ${tabs}×`) : null)));

  // ---- sections ----
  const secRows = Object.entries(r.sections || {}).filter(([, s]) => s.max > 0);
  const sections = secRows.length ? h('div', { class: 'card' }, h('h2', {}, 'Section-wise score'), h('div', { class: 'scroll' }, h('table', { class: 't' },
    h('thead', {}, h('tr', {}, ['Section', 'Score', 'Max', 'Correct', 'Wrong', 'Not attempted', 'Accuracy'].map((x, i) => h('th', { class: i ? 'num' : '' }, x)))),
    h('tbody', {}, secRows.map(([k, s]) => h('tr', {}, h('td', {}, paperName(k)), h('td', { class: 'num' }, round(s.score, 2)), h('td', { class: 'num' }, s.max), h('td', { class: 'num' }, s.correct), h('td', { class: 'num' }, s.wrong), h('td', { class: 'num' }, s.skipped), h('td', { class: 'num' }, `${pct(s.correct, s.correct + s.wrong)}%`))))))) : null;

  // ---- charts ----
  const pq = r.perQuestion || [];
  const topics = {};
  pq.filter((x) => state.qById[x.id]?.kind === 'mcq').forEach((x) => { const t = (topics[x.topic] ||= { c: 0, n: 0 }); t.n++; if (x.outcome === 'correct') t.c++; });
  const charts = mcq.length ? h('div', { class: 'grid g2' },
    h('div', { class: 'card' }, h('h2', {}, 'Time spent per question'), barRows(pq.filter((x) => state.qById[x.id]?.kind === 'mcq').map((x, i) => ({ label: `Q${a.question_ids.indexOf(x.id) + 1} · ${x.outcome}`, value: x.time, max: Math.max(120, ...pq.map((y) => y.time)), color: x.outcome === 'correct' ? 'var(--ok)' : x.outcome === 'wrong' ? 'var(--bad)' : 'var(--grey)' })), { suffix: 's' })),
    h('div', { class: 'card' }, h('h2', {}, 'Topic-wise accuracy'), barRows(Object.entries(topics).map(([t, v]) => ({ label: t, value: pct(v.c, v.n), max: 100, note: `(${v.c}/${v.n})`, color: v.c / v.n >= 0.7 ? 'var(--ok)' : v.c / v.n >= 0.4 ? 'var(--warn)' : 'var(--bad)' })), { suffix: '%' }))) : null;

  // ---- report ----
  const rep = improvementReport(a, qs, history);
  const report = rep.length ? h('div', { class: 'card' }, h('h2', {}, 'Your improvement report'), h('ul', { class: 'report' }, rep.map((x) => h('li', { class: x.kind }, x.text)))) : null;

  // ---- review ----
  const review = h('div', { class: 'card' }, h('h2', {}, 'Question-wise review'));
  qs.forEach((q, i) => {
    const res = resp[q.id] || {}, s = sol[q.id] || {};
    const out = pq.find((x) => x.id === q.id);
    const item = h('div', { class: 'rev-q' },
      h('div', { class: 'row between' }, h('b', {}, `Question ${i + 1} · ${q.topic}`),
        h('span', { class: 'row small' }, out ? h('span', { class: 'tag ' + (out.outcome === 'correct' ? 'ok' : out.outcome === 'wrong' ? 'bad' : out.outcome === 'written' ? '' : 'grey') }, out.outcome === 'correct' ? `+${q.marks}` : out.outcome === 'wrong' ? `${round(out.earned, 2)}` : out.outcome) : null,
          h('span', { class: 'muted' }, `time ${dur(res.time_spent)}`), res.marked ? h('span', { class: 'tag' }, 'marked') : null)),
      q.passage ? h('details', {}, h('summary', {}, 'Passage'), h('div', { class: 'ex-passage' }, q.passage)) : null,
      h('p', { class: 'ex-stem', style: { margin: '6px 0 10px' } }, q.stem));
    if (q.kind === 'mcq') {
      item.append(h('div', { class: 'opts' }, q.options.map((o, k) => h('div', { class: 'opt' + (k === s.answer ? ' correct' : k === res.answer ? ' wrong' : '') },
        h('span', {}, `${String.fromCharCode(65 + k)}. ${o}`, k === s.answer ? ' ✓' : '', k === res.answer && k !== s.answer ? ' (your answer)' : '')))));
      if (s.explanation) item.append(h('p', { class: 'notice info', style: { marginTop: '10px' } }, h('b', {}, 'Explanation: '), s.explanation));
    } else {
      const text = res.text_answer || '';
      const isCounted = counted.includes(q);
      item.append(
        h('div', { class: 'row small', style: { marginBottom: '6px' } }, h('span', {}, `${words(text)} words${q.word_limit ? ` (suggested ${q.word_limit})` : ''} · ${text.length} characters`),
          text && !isCounted ? h('span', { class: 'tag grey' }, 'beyond the required number — not counted') : null),
        text ? h('div', { class: 'answer-box' }, text) : h('p', { class: 'muted' }, 'Not answered.'),
        text ? coverageBox(text, s.key_points || []) : null,
        s.model_answer ? h('details', { style: { marginTop: '8px' } }, h('summary', {}, h('b', {}, 'Model answer')), h('div', { class: 'answer-box', style: { marginTop: '6px' } }, s.model_answer)) : null,
        text ? h('div', { style: { marginTop: '8px' } }, evaluationPanel({ question: q, answer: text, attemptId: id, existing: evFor(q.id), onDone: () => setTimeout(() => resultView(main, [id]), 300) })) : null);
    }
    review.append(item);
  });

  main.replaceChildren(
    h('div', { class: 'page-head no-print' }, h('div', {}, h('a', { href: '#/analytics' }, '← Performance analytics')),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => window.print() }, 'Print / save as PDF'),
        h('button', { class: 'btn', onclick: () => launch({ title: a.title + ' (retake)', kind: a.kind, paper: a.paper, mode: a.mode, minutes: Math.round((Date.parse(a.ends_at) - Date.parse(a.started_at)) / 60000), questionIds: a.question_ids, config: { ...a.config, session: undefined } }).catch((e) => toast(e.message, 'err')) }, 'Retake same questions'),
        h('button', { class: 'btn danger', onclick: async () => { if (await confirmBox('Delete attempt', 'Delete this attempt and its answers permanently?', 'Delete', true)) { await api.deleteAttempt(id); toast('Attempt deleted'); go('#/analytics'); } } }, 'Delete'))),
    banner, hero, sections, charts, report, review);
}

async function sessionSummary(sess, evals) {
  const parts = await Promise.all(sess.parts.map((p) => api.attempt(p.attemptId)));
  let total = 0, maxTotal = 0;
  const rows = sess.parts.map((p, i) => {
    const a = parts[i]; if (!a) return null;
    let score = a.max_score > 0 ? +a.score : 0;
    let note = a.max_score > 0 ? `${round(a.score, 2)} / ${a.max_score}` : '';
    if (p.part === 'descriptive') {
      const ev = a.question_ids.map((qid) => evals.find((e) => e.question_id === qid && e.attempt_id === a.id)).filter(Boolean).slice(0, a.config?.attemptRequired || 4);
      score = ev.reduce((s, e) => s + +e.est_marks, 0);
      note = ev.length ? `${round(score, 1)} (AI estimate, ${ev.length} evaluated)` : 'not evaluated';
    }
    total += score;
    maxTotal += a.max_score > 0 ? +a.max_score : (a.config?.sections || []).reduce((m, x) => m + (x.marks || 0) * x.choose, 0);
    return h('tr', {}, h('td', {}, p.label), h('td', { class: 'num' }, note), h('td', {}, h('a', { href: `#/result/${a.id}` }, 'Open')));
  });
  return h('div', { class: 'card' }, h('h2', {}, `${sess.title} — complete`),
    h('table', { class: 't' }, h('tbody', {}, rows, h('tr', {}, h('th', {}, 'Total (objective + AI-estimated descriptive)'), h('th', { class: 'num' }, `${round(total, 1)} / ${maxTotal}`), h('th', {})))),
    h('p', { class: 'small muted' }, 'Evaluate each descriptive answer with AI to complete the estimate. AI marks are practice estimates, not official RBI marking.'));
}
