// Aggregate statistics from attempts and evaluations (no hard-coded results).
import { state } from './api/index.js';
import { pct, round } from './util.js';

export function computeStats(attempts, evals) {
  const done = attempts.filter((a) => a.status === 'submitted');
  const obj = done.filter((a) => a.max_score > 0);
  let correct = 0, wrong = 0, skipped = 0, descN = 0, time = 0, timeN = 0, words = 0;
  const topics = {}, papers = {};
  for (const a of done) {
    const r = a.result || {};
    correct += r.correct || 0; wrong += r.wrong || 0; skipped += r.skipped || 0; descN += r.descriptive || 0;
    for (const x of r.perQuestion || []) {
      const q = state.qById[x.id];
      if (!q) continue;
      if (q.kind === 'mcq') {
        if (x.time) { time += x.time; timeN++; }
        const t = (topics[`${q.paper}|${q.topic}`] ||= { paper: q.paper, topic: q.topic, c: 0, w: 0, s: 0 });
        if (x.outcome === 'correct') t.c++; else if (x.outcome === 'wrong') t.w++; else t.s++;
      } else if (x.outcome === 'written') words += x.words || 0;
    }
    for (const [p, s] of Object.entries(r.sections || {})) {
      if (!s.max) continue;
      const pp = (papers[p] ||= { score: 0, max: 0, n: 0 }); pp.score += +s.score; pp.max += +s.max; pp.n++;
    }
  }
  const evalPct = evals.filter((e) => e.max_marks > 0).map((e) => ({ date: e.created_at, pct: pct(e.est_marks, e.max_marks, 1), q: state.qById[e.question_id] }));
  const topicList = Object.values(topics).map((t) => ({ ...t, n: t.c + t.w + t.s, acc: pct(t.c, t.c + t.w), att: t.c + t.w }));
  return {
    attempts: done.length,
    mocks: done.filter((a) => ['full', 'paper', 'custom'].includes(a.kind)).length,
    inProgress: attempts.filter((a) => a.status === 'in_progress').length,
    objAttempted: correct + wrong, correct, wrong, skipped,
    descSubmitted: descN,
    avgScorePct: obj.length ? round(obj.reduce((s, a) => s + pct(a.score, a.max_score, 1), 0) / obj.length, 1) : null,
    accuracy: correct + wrong ? pct(correct, correct + wrong, 1) : null,
    avgTime: timeN ? round(time / timeN, 0) : null,
    avgWords: descN ? round(words / descN, 0) : null,
    descAvgPct: evalPct.length ? round(evalPct.reduce((s, e) => s + e.pct, 0) / evalPct.length, 1) : null,
    evaluations: evals.length,
    trend: obj.slice().reverse().map((a) => ({ y: pct(a.score, a.max_score, 1), label: new Date(a.started_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), title: a.title })),
    descTrend: evalPct.slice().reverse().map((e) => ({ y: e.pct, label: new Date(e.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) })),
    topics: topicList,
    weak: topicList.filter((t) => t.att >= 2 && t.acc < 50).sort((a, b) => a.acc - b.acc),
    strong: topicList.filter((t) => t.att >= 3 && t.acc >= 75).sort((a, b) => b.acc - a.acc),
    papers,
  };
}
