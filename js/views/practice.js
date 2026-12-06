import { api, state } from '../api/index.js';
import { h, toast, paperName, dateStr, round, pct } from '../util.js';
import { MODES } from '../pattern.js';
import { objectiveSpec, descriptiveSpec, fullMockParts, paperParts } from '../builder.js';
import { launch } from './exam.js';
import { startSession, sessions, continueSession } from '../session.js';
import { pattern } from '../app.js';

export function modePicker(initial = 'strict') {
  const wrap = h('div', { class: 'row' });
  const val = { v: state.profile?.settings?.defaultMode || initial };
  const draw = () => wrap.replaceChildren(...Object.entries(MODES).map(([k, m]) => h('label', { class: 'check card', style: { flex: '1 1 240px', margin: 0, cursor: 'pointer', borderColor: val.v === k ? 'var(--blue)' : '' } },
    h('input', { type: 'radio', name: 'mode-' + wrap.dataset.k, checked: val.v === k, onchange: () => { val.v = k; draw(); } }), h('span', {}, h('b', {}, m.label), h('br'), h('span', { class: 'small muted' }, m.desc)))));
  wrap.dataset.k = Math.random().toString(36).slice(2);
  draw();
  return { el: wrap, get value() { return val.v; } };
}

const head = (title, sub) => h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, title), sub ? h('p', {}, sub) : null));
const safeLaunch = async (fn) => { try { await launch(fn()); } catch (e) { toast(e.message, 'err'); } };
const topicsOf = (paper, kind) => [...new Set(state.questions.filter((q) => q.paper === paper && q.kind === kind && q.status === 'published').map((q) => q.topic))].sort();

function recentList(filter, empty) {
  const box = h('div', {}, h('div', { class: 'empty' }, 'Loading…'));
  api.attempts().then((list) => {
    const rows = list.filter(filter).slice(0, 8);
    if (!rows.length) return box.replaceChildren(h('div', { class: 'empty' }, empty));
    box.replaceChildren(h('div', { class: 'scroll' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, h('th', {}, 'Test'), h('th', {}, 'Mode'), h('th', {}, 'Date'), h('th', { class: 'num' }, 'Score'), h('th', {}))),
      h('tbody', {}, rows.map((a) => h('tr', {}, h('td', {}, a.title), h('td', {}, MODES[a.mode]?.label || a.mode), h('td', {}, dateStr(a.started_at)),
        h('td', { class: 'num' }, a.status === 'submitted' ? (a.max_score > 0 ? `${round(a.score, 2)} / ${a.max_score}` : 'descriptive') : h('span', { class: 'tag ai' }, 'in progress')),
        h('td', {}, h('a', { class: 'btn sm', href: a.status === 'submitted' ? `#/result/${a.id}` : `#/exam/${a.id}` }, a.status === 'submitted' ? 'Review' : 'Resume'))))))));
  }).catch((e) => box.replaceChildren(h('div', { class: 'notice' }, e.message)));
  return box;
}

// ======================= OBJECTIVE =======================
export function objectiveView(main) {
  const P = pattern();
  const mode = modePicker();
  const paperCard = (paper) => {
    const cfg = P.papers[paper].objective;
    const topics = topicsOf(paper, 'mcq');
    const count = h('select', {}, [10, 15, 20, 30].map((n) => h('option', { value: n }, `${n} questions`)));
    const sel = h('select', { multiple: true, size: Math.min(6, topics.length), 'aria-label': 'Topics' }, topics.map((t) => h('option', { value: t }, t)));
    return h('div', { class: 'card' },
      h('h2', {}, paperName(paper)),
      h('p', { class: 'muted' }, `Exam pattern: ${cfg.questions} questions (${cfg.oneMark} × 1 mark, ${cfg.twoMark} × 2 marks) = ${cfg.marks} marks in ${cfg.minutes} minutes, −${P.negative} × marks per wrong answer.`),
      h('button', { class: 'btn primary', onclick: () => safeLaunch(() => objectiveSpec(paper, { mode: mode.value })) }, `Full objective section (${cfg.minutes} min)`),
      h('h3', { style: { marginTop: '16px' } }, 'Quick practice'),
      h('div', { class: 'grid g2' }, h('label', { class: 'f' }, 'Number of questions', count), h('label', { class: 'f' }, 'Topics (optional — Ctrl/Cmd-click for several)', sel)),
      h('button', { class: 'btn', onclick: () => safeLaunch(() => objectiveSpec(paper, { mode: mode.value, count: +count.value, topics: [...sel.selectedOptions].map((o) => o.value) })) }, 'Start quick practice'));
  };
  const engTopics = topicsOf('ENG', 'mcq');
  main.replaceChildren(
    head('Phase II – Objective practice', 'Computer-based test interface with question palette, negative marking and a scorecard.'),
    h('div', { class: 'card' }, h('h3', {}, 'Mode'), mode.el),
    h('div', { class: 'grid g2', style: { marginTop: '14px' } }, paperCard('ESI'), paperCard('FM')),
    engTopics.length ? h('div', { class: 'card' }, h('h2', {}, 'English writing-skills drills'), h('p', { class: 'muted' }, 'Paper II is fully descriptive in the exam. These short grammar and usage drills support your writing; they are not part of the paper pattern.'),
      h('button', { class: 'btn', onclick: () => safeLaunch(() => ({ ...objectiveSpec('ENG', { mode: mode.value, count: 12, minutes: 10 }), title: 'English drills' })) }, 'Start 12-question drill (10 min)')) : null,
    h('div', { class: 'card' }, h('h2', {}, 'Recent objective attempts'), recentList((a) => a.kind === 'objective', 'No objective attempts yet.')));
}

// ======================= DESCRIPTIVE =======================
export function descriptiveView(main, [tab]) {
  const P = pattern();
  const paper = ['ESI', 'FM', 'ENG'].includes(tab) ? tab : 'ESI';
  const mode = modePicker();
  const qs = state.questions.filter((q) => q.paper === paper && q.kind === 'descriptive' && q.status === 'published');
  const types = [...new Set(qs.map((q) => q.qtype))];
  const typeSel = h('select', {}, h('option', { value: '' }, 'All question types'), types.map((t) => h('option', { value: t }, t)));
  const list = h('div', { class: 'qlist' });
  const draw = () => list.replaceChildren(...qs.filter((q) => !typeSel.value || q.qtype === typeSel.value).map((q) => h('div', { class: 'qitem' },
    h('div', { class: 'meta' }, h('span', { class: 'tag' }, `${+q.marks} marks`), q.word_limit ? h('span', { class: 'tag grey' }, `${q.word_limit} words`) : null, h('span', { class: 'tag grey' }, q.qtype), h('span', { class: 'tag grey' }, q.topic),
      h('span', { class: 'tag ' + (q.source === 'pyq' && q.verified ? 'pyq' : q.source === 'ai' ? 'ai' : 'grey') }, q.source === 'pyq' && q.verified ? `Verified PYQ ${q.year || ''}` : q.source === 'ai' ? 'AI-generated practice' : 'Practice question')),
    h('div', { class: 'stem' }, q.stem),
    h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn sm primary', onclick: () => safeLaunch(() => descriptiveSpec(paper, { mode: mode.value, single: q.id })) }, 'Write answer (timed)')))));
  typeSel.addEventListener('change', draw); draw();
  const d = P.papers[paper].descriptive;
  const patternText = paper === 'ENG'
    ? `Exam pattern: ${d.sections.map((s) => `${s.label} (${s.marks} marks)`).join(', ')} — ${d.marks} marks in ${d.minutes} minutes.`
    : `Exam pattern: 6 questions shown (3 × 15 marks, 3 × 10 marks); attempt any 4 (2 of each) = ${d.marks} marks in ${d.minutes} minutes. Suggested length here: about ${d.words[15]} words for 15 marks and ${d.words[10]} for 10 marks.`;
  main.replaceChildren(
    head('Phase II – Descriptive answer writing', 'Timed typing practice with live word count, autosave and draft recovery.'),
    h('div', { class: 'row', style: { marginBottom: '14px' } }, ['ESI', 'FM', 'ENG'].map((p) => h('a', { class: 'btn' + (p === paper ? ' primary' : ''), href: `#/descriptive/${p}` }, paperName(p)))),
    h('div', { class: 'card' }, h('h3', {}, 'Mode'), mode.el),
    h('div', { class: 'card' }, h('h2', {}, `Full descriptive section — ${paperName(paper)}`), h('p', { class: 'muted' }, patternText),
      h('button', { class: 'btn primary', onclick: () => safeLaunch(() => descriptiveSpec(paper, { mode: mode.value })) }, `Start full section (${d.minutes} min)`)),
    h('div', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, 'Single-question practice'), typeSel), list));
}

// ======================= MOCK TESTS =======================
export async function mockView(main) {
  const mode = modePicker('strict');
  const P = pattern();
  const go = (title, parts) => startSession(title, parts, mode.value).catch((e) => toast(e.message, 'err'));
  const open = sessions().filter((s) => s.parts.some((p) => p.attemptId) && s.parts.some((p) => !p.attemptId));
  const tests = await api.tests().catch(() => []);
  const dur = (paper) => (P.papers[paper].objective?.minutes || 0) + P.papers[paper].descriptive.minutes;
  main.replaceChildren(
    head('Full-length mock tests', 'Each part runs with its own timer, as in the online examination. Your progress is kept between parts.'),
    open.length ? h('div', { class: 'notice info' }, h('b', {}, 'Unfinished mock: '), open[0].title, ` — ${open[0].parts.filter((p) => p.attemptId).length} of ${open[0].parts.length} parts done. `,
      h('button', { class: 'btn sm primary', onclick: () => continueSession(open[0].id).catch((e) => toast(e.message, 'err')) }, 'Continue next part')) : null,
    h('div', { class: 'card' }, h('h3', {}, 'Mode'), mode.el),
    h('div', { class: 'grid g2', style: { marginTop: '14px' } },
      h('div', { class: 'card' }, h('h2', {}, 'Full Phase II mock examination'),
        h('p', { class: 'muted' }, `Paper I (ESI), Paper II (English) and Paper III (F&M): ${fullMockParts().length} timed parts, ${dur('ESI') + P.papers.ENG.descriptive.minutes + dur('FM')} minutes in total, 300 marks.`),
        h('ol', { class: 'small' }, fullMockParts().map((p) => h('li', {}, p.label))),
        h('button', { class: 'btn primary', onclick: () => go('Full Phase II mock', fullMockParts()) }, 'Start full mock')),
      h('div', { class: 'card' }, h('h2', {}, 'Individual paper mock tests'),
        h('p', { class: 'muted' }, 'One complete paper, objective and descriptive parts back to back.'),
        h('div', { class: 'grid' }, ['ESI', 'ENG', 'FM'].map((p) => h('button', { class: 'btn', onclick: () => go(`${paperName(p)} mock`, paperParts(p)) }, `${paperName(p)} · ${p === 'ENG' ? P.papers.ENG.descriptive.minutes : dur(p)} min`))))),
    tests.length ? h('div', { class: 'card' }, h('h2', {}, 'Mock tests set by the administrator'), h('div', { class: 'qlist' }, tests.map((t) => h('div', { class: 'qitem row between' },
      h('div', {}, h('b', {}, t.title), h('br'), h('span', { class: 'small muted' }, `${t.config.questionIds?.length || 0} questions · ${t.config.minutes} min · ${t.config.paper || ''}`)),
      h('button', { class: 'btn sm primary', onclick: () => safeLaunch(() => ({ title: t.title, kind: 'custom', paper: t.config.paper, mode: mode.value, minutes: t.config.minutes, questionIds: t.config.questionIds,
        config: { negative: P.negative, part: t.config.part || 'mixed', attemptRequired: t.config.attemptRequired, sections: t.config.sections } })) }, 'Start'))))) : null,
    h('div', { class: 'card' }, h('h2', {}, 'Recent mock attempts'), recentList((a) => a.kind === 'full' || a.kind === 'paper' || a.kind === 'custom', 'No mock attempts yet.')));
}

// ======================= SECTIONAL =======================
export function sectionalView(main) {
  const mode = modePicker();
  const paperSel = h('select', {}, ['ESI', 'FM'].map((p) => h('option', { value: p }, paperName(p))));
  const topicBox = h('div', { class: 'grid g3' });
  const drawTopics = () => {
    const qs = state.questions.filter((q) => q.paper === paperSel.value && q.kind === 'mcq' && q.status === 'published');
    const byTopic = {}; qs.forEach((q) => (byTopic[q.topic] = (byTopic[q.topic] || 0) + 1));
    topicBox.replaceChildren(...Object.entries(byTopic).sort().map(([t, n]) => h('div', { class: 'card', style: { margin: 0 } },
      h('b', {}, t), h('p', { class: 'small muted' }, `${n} questions`),
      h('button', { class: 'btn sm primary', onclick: () => safeLaunch(() => objectiveSpec(paperSel.value, { mode: mode.value, topics: [t], count: Math.min(n, 15), title: `Sectional test — ${t}` })) }, 'Start'))));
  };
  paperSel.addEventListener('change', drawTopics); drawTopics();
  main.replaceChildren(head('Sectional mock tests', 'Topic-wise objective tests to strengthen weak areas.'),
    h('div', { class: 'card' }, h('h3', {}, 'Mode'), mode.el),
    h('div', { class: 'card' }, h('label', { class: 'f', style: { maxWidth: '380px' } }, 'Paper', paperSel), topicBox));
}

// ======================= PREVIOUS YEAR =======================
export function pyqView(main) {
  const qs = state.questions.filter((q) => q.source === 'pyq' && q.verified && q.status === 'published');
  const mode = modePicker();
  const byYear = {}; qs.forEach((q) => (byYear[q.year || 'Year not set'] ||= []).push(q));
  main.replaceChildren(head('Previous year questions', 'Only questions verified by an administrator against an official or reliable source are listed here.'),
    !qs.length ? h('div', { class: 'card' }, h('div', { class: 'empty' },
      h('p', {}, 'No verified previous-year questions have been added yet.'),
      h('p', { class: 'small' }, 'The built-in bank contains practice questions written for this simulator, which are clearly labelled as such. RBI does not publish its Phase II question papers, so previous-year questions can only be added from memory-based sources after checking. ',
        state.isAdmin ? h('a', { href: '#/admin' }, 'Add verified questions in the Admin panel.') : 'Ask your administrator to add verified questions.'))) :
      h('div', {}, h('div', { class: 'card' }, h('h3', {}, 'Mode'), mode.el), Object.entries(byYear).sort().reverse().map(([y, list]) => h('div', { class: 'card' },
        h('div', { class: 'row between' }, h('h2', {}, String(y)), h('span', { class: 'muted' }, `${list.length} questions`)),
        ['ESI', 'FM', 'ENG'].map((p) => {
          const m = list.filter((q) => q.paper === p && q.kind === 'mcq').map((q) => q.id), d = list.filter((q) => q.paper === p && q.kind === 'descriptive').map((q) => q.id);
          return m.length || d.length ? h('div', { class: 'row', style: { margin: '6px 0' } }, h('b', { style: { minWidth: '120px' } }, paperName(p).split('–')[0]),
            m.length ? h('button', { class: 'btn sm', onclick: () => safeLaunch(() => objectiveSpec(p, { mode: mode.value, ids: m, title: `PYQ ${y} — ${p} objective` })) }, `Objective (${m.length})`) : null,
            d.length ? h('button', { class: 'btn sm', onclick: () => safeLaunch(() => ({ title: `PYQ ${y} — ${p} descriptive`, kind: 'descriptive', paper: p, mode: mode.value, minutes: 90, questionIds: d, config: { part: 'descriptive', attemptRequired: Math.min(4, d.length) } })) }, `Descriptive (${d.length})`) : null) : null;
        })))));
}

export { pct };
