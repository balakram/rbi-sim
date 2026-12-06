import { api, state } from '../api/index.js';
import { h, lineChart, barRows, round, pct, dateStr, paperName } from '../util.js';
import { computeStats } from '../stats.js';
import { MODES } from '../pattern.js';

const kpi = (v, l) => h('div', { class: 'kpi' }, h('b', {}, v == null ? '—' : String(v)), h('span', {}, l));

export async function analyticsView(main) {
  const [attempts, evals] = await Promise.all([api.attempts(), api.evaluations()]);
  const s = computeStats(attempts, evals);
  const trend = h('div', { class: 'chart' }), dtrend = h('div', { class: 'chart' });
  const totalQ = s.correct + s.wrong + s.skipped;

  const crit = {};
  for (const e of evals) for (const c of e.result?.criteria || []) { const x = (crit[c.name] ||= { sum: 0, n: 0 }); x.sum += c.score; x.n++; }

  const advice = [];
  if (s.accuracy != null && s.accuracy < 70) advice.push('Accuracy is below 70%: with negative marking, guessing is costing you. Attempt fewer, surer questions and revise weak topics.');
  if (s.avgTime != null && s.avgTime > 70) advice.push(`Average ${s.avgTime}s per objective question — aim for about 60s. Practise timed sectional tests.`);
  if (s.weak.length) advice.push(`Focus topics: ${s.weak.slice(0, 5).map((t) => t.topic).join(', ')}.`);
  if (s.avgWords != null && s.avgWords < 250) advice.push(`Average descriptive answer length is ${s.avgWords} words — most 15-mark answers need 400+ words with examples.`);
  const weakest = Object.entries(crit).map(([k, v]) => [k, v.sum / v.n]).sort((a, b) => a[1] - b[1])[0];
  if (weakest) advice.push(`Lowest-scoring writing criterion so far: ${weakest[0]} (${round(weakest[1], 1)}/10).`);
  if (!advice.length && s.attempts) advice.push('Keep going — take a full mock under strict mode to test your time management.');

  main.replaceChildren(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Performance analytics'), h('p', {}, 'Calculated from your submitted attempts and AI evaluations.'))),
    h('div', { class: 'kpis' },
      kpi(s.avgScorePct == null ? null : `${s.avgScorePct}%`, 'average objective score'), kpi(s.accuracy == null ? null : `${s.accuracy}%`, 'accuracy'),
      kpi(s.objAttempted, 'questions attempted'), kpi(s.correct, 'correct'), kpi(s.wrong, 'incorrect'), kpi(s.skipped, 'unattempted'),
      kpi(s.avgTime == null ? null : `${s.avgTime}s`, 'avg time / question'), kpi(s.descSubmitted, 'descriptive answers'),
      kpi(s.avgWords, 'average words per answer'), kpi(s.descAvgPct == null ? null : `${s.descAvgPct}%`, 'descriptive AI estimate')),
    advice.length ? h('div', { class: 'card' }, h('h2', {}, 'Personalised improvement plan'), h('ul', { class: 'report' }, advice.map((a) => h('li', { class: 'warn' }, a)))) : null,
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h2', {}, 'Objective score trend'), trend),
      h('div', { class: 'card' }, h('h2', {}, 'Descriptive score trend (AI estimate)'), dtrend)),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h2', {}, 'Subject-wise performance'), barRows(Object.entries(s.papers).map(([p, v]) => ({ label: paperName(p), value: pct(v.score, v.max, 1), max: 100, note: `(${v.n} tests)` })), { suffix: '%' })),
      h('div', { class: 'card' }, h('h2', {}, 'Attempt breakdown'), barRows(totalQ ? [
        { label: 'Correct', value: s.correct, max: totalQ, color: 'var(--ok)' }, { label: 'Incorrect', value: s.wrong, max: totalQ, color: 'var(--bad)' },
        { label: 'Unattempted', value: s.skipped, max: totalQ, color: 'var(--grey)' }] : []))),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h2', {}, 'Topic-wise accuracy'), barRows(s.topics.filter((t) => t.att).sort((a, b) => a.acc - b.acc).map((t) => ({ label: `${t.topic} (${t.paper})`, value: t.acc, max: 100, note: `(${t.c}/${t.att})`, color: t.acc >= 75 ? 'var(--ok)' : t.acc >= 50 ? 'var(--warn)' : 'var(--bad)' })), { suffix: '%' })),
      h('div', { class: 'card' }, h('h2', {}, 'Writing criteria (average AI score)'), barRows(Object.entries(crit).map(([k, v]) => ({ label: k, value: v.sum / v.n, max: 10, note: `(${v.n})` })), { suffix: '/10', empty: 'Evaluate descriptive answers with AI to see this.' }))),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h2', {}, 'Weak topics'), s.weak.length ? h('ul', {}, s.weak.map((t) => h('li', {}, `${t.topic} — ${t.acc}% (${t.c}/${t.att})`))) : h('p', { class: 'muted' }, 'None identified yet (needs at least 2 attempted questions in a topic).')),
      h('div', { class: 'card' }, h('h2', {}, 'Strong topics'), s.strong.length ? h('ul', {}, s.strong.map((t) => h('li', {}, `${t.topic} — ${t.acc}% (${t.c}/${t.att})`))) : h('p', { class: 'muted' }, 'None yet (needs 3+ attempted questions at 75%+).'))),
    h('div', { class: 'card' }, h('h2', {}, 'All attempts'), attempts.length ? h('div', { class: 'scroll' }, h('table', { class: 't' },
      h('thead', {}, h('tr', {}, ['Test', 'Mode', 'Date', 'Score', 'Accuracy', ''].map((x, i) => h('th', { class: i === 3 || i === 4 ? 'num' : '' }, x)))),
      h('tbody', {}, attempts.map((a) => h('tr', {}, h('td', {}, a.title), h('td', {}, MODES[a.mode]?.label), h('td', {}, dateStr(a.started_at)),
        h('td', { class: 'num' }, a.status !== 'submitted' ? 'in progress' : a.max_score > 0 ? `${round(a.score, 2)} / ${a.max_score}` : 'descriptive'),
        h('td', { class: 'num' }, a.result && (a.result.correct + a.result.wrong) ? `${pct(a.result.correct, a.result.correct + a.result.wrong)}%` : '—'),
        h('td', {}, h('a', { class: 'btn sm', href: a.status === 'submitted' ? `#/result/${a.id}` : `#/exam/${a.id}` }, a.status === 'submitted' ? 'Report' : 'Resume'))))))) : h('div', { class: 'empty' }, 'No attempts yet.')),
  );
  lineChart(trend, { series: [{ name: 'Score', color: '#1d4f91', points: s.trend }], ySuffix: '%', yMax: 100, empty: 'Take an objective test to start the trend.' });
  lineChart(dtrend, { series: [{ name: 'AI estimate', color: '#b26a00', points: s.descTrend }], ySuffix: '%', yMax: 100, yMin: 0, empty: 'Evaluate descriptive answers with AI to start the trend.' });
}
