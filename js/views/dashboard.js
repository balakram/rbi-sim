import { api, state } from '../api/index.js';
import { h, lineChart, dateStr, dayStr, round, todayISO, toast } from '../util.js';
import { computeStats } from '../stats.js';
import { MODES } from '../pattern.js';
import { pattern } from '../app.js';

const kpi = (v, l) => h('div', { class: 'kpi' }, h('b', {}, v == null ? '—' : String(v)), h('span', {}, l));

export async function dashboardView(main) {
  const [attempts, evals, sched] = await Promise.all([api.attempts(), api.evaluations(), api.schedule()]);
  const s = computeStats(attempts, evals);
  const name = state.profile?.full_name;
  const P = pattern();

  const sections = [
    ['objective', 'Phase II objective practice', 'CBT interface, negative marking, scorecard'],
    ['descriptive', 'Phase II descriptive practice', 'Timed typing, word count, AI feedback'],
    ['mock', 'Full-length Phase II mocks', 'All three papers, separately timed parts'],
    ['sectional', 'Sectional mock tests', 'Topic-wise objective tests'],
    ['interview', 'Phase III interview preparation', 'Question bank, mock interview, feedback'],
    ['pyq', 'Previous year questions', 'Verified questions only'],
    ['history', 'My answer writing history', 'Every descriptive answer and evaluation'],
    ['analytics', 'Performance analytics', 'Trends, weak and strong topics'],
    ['bank', 'Question bank', 'Filter, bookmark, notes, custom tests'],
    ['settings', 'Settings', 'Profile, preferences, data export'],
  ];

  // schedule
  const sBox = h('div', { class: 'schedule' });
  const drawSched = async () => {
    const list = await api.schedule();
    const today = todayISO();
    const upcoming = list.filter((x) => x.day >= today || !x.done).slice(0, 8);
    const day = h('input', { type: 'date', value: today, 'aria-label': 'Date' });
    const title = h('input', { type: 'text', placeholder: 'e.g. ESI descriptive: 2 answers', 'aria-label': 'Task' });
    sBox.replaceChildren(
      upcoming.length ? h('ul', {}, upcoming.map((x) => h('li', { class: x.done ? 'done' : '' },
        h('input', { type: 'checkbox', checked: x.done, 'aria-label': 'Done', onchange: async (e) => { await api.updateSchedule(x.id, { done: e.target.checked }); drawSched(); } }),
        h('span', { style: { flex: 1 } }, h('b', {}, dayStr(x.day) + ' · '), x.title, x.day < today && !x.done ? h('span', { class: 'tag bad', style: { marginLeft: '6px' } }, 'overdue') : null),
        h('button', { class: 'icon', 'aria-label': 'Delete', onclick: async () => { await api.deleteSchedule(x.id); drawSched(); } }, '×')))) : h('p', { class: 'muted' }, 'Nothing scheduled. Plan your next sessions below.'),
      h('form', { class: 'row', onsubmit: async (e) => { e.preventDefault(); if (!title.value.trim()) return; try { await api.addSchedule(day.value, title.value.trim()); drawSched(); } catch (ex) { toast(ex.message, 'err'); } } },
        h('div', { style: { width: '150px' } }, day), h('div', { style: { flex: 1, minWidth: '160px' } }, title), h('button', { class: 'btn primary', type: 'submit' }, 'Add')));
  };
  drawSched();

  const chart = h('div', { class: 'chart' });
  const recent = attempts.slice(0, 6);
  main.replaceChildren(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, name ? `Welcome, ${name}` : 'Dashboard'),
      h('p', {}, `Phase II pattern: Paper I (ESI) and Paper III (F&M) — ${P.papers.ESI.objective.marks} objective + ${P.papers.ESI.descriptive.marks} descriptive marks each; Paper II (English) — ${P.papers.ENG.descriptive.marks} marks descriptive. Interview: ${P.interviewMarks} marks.`)),
      h('a', { class: 'btn primary', href: '#/mock' }, 'Take a mock test')),
    api.mode === 'local' ? h('div', { class: 'notice info' }, h('b', {}, 'Local demo mode. '), 'Everything works and is stored in this browser only. Connect Supabase (see SETUP.md) for accounts, synced history and AI evaluation.') : null,
    s.inProgress ? h('div', { class: 'notice' }, `You have ${s.inProgress} unfinished attempt(s). `, h('a', { href: `#/exam/${attempts.find((a) => a.status === 'in_progress').id}` }, 'Resume now'), ' — the timer keeps running on the server.') : null,
    h('div', { class: 'kpis' },
      kpi(s.mocks, 'mock examinations attempted'), kpi(s.attempts, 'tests attempted in all'), kpi(s.objAttempted, 'objective questions attempted'),
      kpi(s.descSubmitted, 'descriptive answers submitted'), kpi(s.avgScorePct == null ? null : `${s.avgScorePct}%`, 'average objective score'),
      kpi(s.accuracy == null ? null : `${s.accuracy}%`, 'accuracy on attempted'), kpi(s.avgTime == null ? null : `${s.avgTime}s`, 'average time per question'),
      kpi(s.descAvgPct == null ? null : `${s.descAvgPct}%`, `descriptive (AI est., ${s.evaluations} evaluated)`)),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h2', {}, 'Improvement over time'), chart, h('div', { class: 'legend' }, h('span', {}, h('i', { style: { background: 'var(--blue)' } }), 'objective score %'), h('span', {}, h('i', { style: { background: '#b26a00' } }), 'descriptive AI estimate %'))),
      h('div', { class: 'card' }, h('h2', {}, 'Practice schedule'), sBox)),
    h('div', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, 'Recent examination attempts'), h('a', { href: '#/analytics' }, 'All attempts →')),
      recent.length ? h('div', { class: 'scroll' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, h('th', {}, 'Test'), h('th', {}, 'Mode'), h('th', {}, 'Date'), h('th', { class: 'num' }, 'Score'), h('th', {}))),
        h('tbody', {}, recent.map((a) => h('tr', {}, h('td', {}, a.title), h('td', {}, MODES[a.mode]?.label), h('td', {}, dateStr(a.started_at)),
          h('td', { class: 'num' }, a.status !== 'submitted' ? 'in progress' : a.max_score > 0 ? `${round(a.score, 2)} / ${a.max_score}` : `${a.result?.descriptive || 0} answers`),
          h('td', {}, h('a', { class: 'btn sm', href: a.status === 'submitted' ? `#/result/${a.id}` : `#/exam/${a.id}` }, a.status === 'submitted' ? 'Review' : 'Resume'))))))) : h('div', { class: 'empty' }, 'No attempts yet — start with an objective practice test or a single descriptive question.')),
    h('h2', { style: { margin: '20px 0 10px' } }, 'Sections'),
    h('div', { class: 'grid g3' }, sections.map(([k, t, d]) => h('a', { class: 'card section-card', href: '#/' + k, style: { margin: 0 } }, h('b', {}, t), h('span', { class: 'small muted' }, d)))),
  );
  lineChart(chart, { series: [{ name: 'Objective score', color: '#1d4f91', points: s.trend }, { name: 'Descriptive (AI est.)', color: '#b26a00', points: s.descTrend, dash: '5 4' }].filter((x) => x.points.length || x.name === 'Objective score'), yMax: 100, ySuffix: '%', empty: 'Your scores will appear here after your first test.' });
}
