import { api, state } from '../api/index.js';
import { h, toast, paperName, debounce, modal } from '../util.js';
import { objectiveSpec, descriptiveSpec } from '../builder.js';
import { launch } from './exam.js';
import { pattern } from '../app.js';

const srcTag = (q) => q.source === 'pyq' && q.verified ? h('span', { class: 'tag pyq' }, `Verified PYQ ${q.year || ''}`)
  : q.source === 'pyq' ? h('span', { class: 'tag grey' }, 'PYQ (unverified)')
  : q.source === 'ai' ? h('span', { class: 'tag ai' }, 'AI-generated practice') : h('span', { class: 'tag grey' }, 'Practice question');

export async function bankView(main) {
  const [bookmarks, notes, attempts] = await Promise.all([api.bookmarks(), api.notes(), api.attempts()]);
  const bm = new Set(bookmarks);
  const selected = new Set();
  // latest outcome per objective question
  const lastOutcome = {};
  for (const a of attempts.slice().reverse()) for (const x of a.result?.perQuestion || []) lastOutcome[x.id] = x.outcome;
  const incorrect = Object.entries(lastOutcome).filter(([id, o]) => o === 'wrong' && state.qById[id]?.kind === 'mcq').map(([id]) => id);

  const all = state.questions.filter((q) => q.kind !== 'interview');
  const uniq = (f) => [...new Set(all.map(f).filter((x) => x !== null && x !== undefined && x !== ''))].sort();
  const sel = (label, opts, fmt = (x) => x) => h('select', { 'aria-label': label }, h('option', { value: '' }, label), opts.map((o) => h('option', { value: o }, fmt(o))));
  const F = {
    q: h('input', { type: 'search', placeholder: 'Search question text…', 'aria-label': 'Search' }),
    paper: sel('All papers', ['ESI', 'FM', 'ENG'], paperName), kind: sel('All kinds', ['mcq', 'descriptive'], (k) => (k === 'mcq' ? 'Objective' : 'Descriptive')),
    topic: sel('All topics', uniq((q) => q.topic)), qtype: sel('All question types', uniq((q) => q.qtype)), difficulty: sel('Any difficulty', ['easy', 'medium', 'hard']),
    marks: sel('Any marks', uniq((q) => +q.marks)), source: sel('Any source', ['practice', 'pyq', 'ai'], (s) => ({ practice: 'Practice', pyq: 'Previous year', ai: 'AI-generated' })[s]),
    year: sel('Any year', uniq((q) => q.year)),
    only: sel('All questions', ['bookmarked', 'incorrect', 'noted'], (x) => ({ bookmarked: 'Bookmarked', incorrect: 'Answered incorrectly last time', noted: 'With my notes' })[x]),
  };
  let shown = 25;
  const list = h('div', { class: 'qlist' });
  const count = h('span', { class: 'muted' });
  const selBar = h('div', { class: 'row' });

  const filtered = () => {
    const text = F.q.value.trim().toLowerCase();
    return all.filter((q) => (!F.paper.value || q.paper === F.paper.value) && (!F.kind.value || q.kind === F.kind.value) && (!F.topic.value || q.topic === F.topic.value)
      && (!F.qtype.value || q.qtype === F.qtype.value) && (!F.difficulty.value || q.difficulty === F.difficulty.value) && (!F.marks.value || +q.marks === +F.marks.value)
      && (!F.source.value || q.source === F.source.value) && (!F.year.value || String(q.year) === F.year.value)
      && (F.only.value !== 'bookmarked' || bm.has(q.id)) && (F.only.value !== 'incorrect' || incorrect.includes(q.id)) && (F.only.value !== 'noted' || notes[q.id])
      && (!text || (q.stem + ' ' + (q.passage || '') + ' ' + q.topic).toLowerCase().includes(text)));
  };

  const item = (q) => {
    const sol = h('div');
    const noteArea = h('textarea', { rows: 3, placeholder: 'Your note on this question…', value: notes[q.id]?.body || '' });
    const noteBox = h('div', { hidden: !notes[q.id] }, noteArea, h('button', { class: 'btn sm', onclick: async () => { try { await api.saveNote(q.id, noteArea.value); notes[q.id] = noteArea.value.trim() ? { body: noteArea.value } : undefined; toast('Note saved', 'ok'); } catch (e) { toast(e.message, 'err'); } } }, 'Save note'));
    const star = h('button', { class: 'btn sm', 'aria-pressed': bm.has(q.id), onclick: async () => { const on = await api.toggleBookmark(q.id); on ? bm.add(q.id) : bm.delete(q.id); star.textContent = on ? '★ Bookmarked' : '☆ Bookmark'; } }, bm.has(q.id) ? '★ Bookmarked' : '☆ Bookmark');
    const cb = h('input', { type: 'checkbox', checked: selected.has(q.id), 'aria-label': 'Select for custom test', onchange: (e) => { e.target.checked ? selected.add(q.id) : selected.delete(q.id); drawSel(); } });
    return h('div', { class: 'qitem' },
      h('div', { class: 'meta' }, cb, h('span', { class: 'tag' }, q.paper), h('span', { class: 'tag grey' }, q.kind === 'mcq' ? 'Objective' : 'Descriptive'), h('span', { class: 'tag grey' }, `${+q.marks} mark${+q.marks === 1 ? '' : 's'}`),
        h('span', { class: 'tag grey' }, q.topic), h('span', { class: 'tag grey' }, q.qtype), h('span', { class: 'tag grey' }, q.difficulty), srcTag(q),
        incorrect.includes(q.id) ? h('span', { class: 'tag bad' }, 'wrong last time') : null),
      h('div', { class: 'stem' }, q.stem),
      q.kind === 'mcq' ? h('ol', { type: 'A', class: 'small' }, q.options.map((o) => h('li', {}, o))) : null,
      h('div', { class: 'row', style: { marginTop: '8px' } }, star,
        h('button', { class: 'btn sm', onclick: () => { noteBox.hidden = !noteBox.hidden; } }, notes[q.id] ? 'Edit note' : 'Add note'),
        h('button', { class: 'btn sm', onclick: async () => {
          try {
            const s = await api.practiceSolution(q.id);
            sol.replaceChildren(q.kind === 'mcq'
              ? h('div', { class: 'notice info' }, h('b', {}, `Answer: ${String.fromCharCode(65 + s.answer)}. `), s.explanation || '')
              : h('details', { open: true }, h('summary', {}, 'Model answer'), h('div', { class: 'answer-box' }, s?.model_answer || 'No model answer yet.')));
          } catch (e) { toast(e.message, 'err'); }
        } }, q.kind === 'mcq' ? 'Show answer' : 'Show model answer'),
        h('button', { class: 'btn sm primary', onclick: () => practise([q.id]) }, 'Practise')),
      noteBox, sol);
  };

  const draw = () => {
    const rows = filtered();
    count.textContent = `${rows.length} question${rows.length === 1 ? '' : 's'}`;
    list.replaceChildren(...rows.slice(0, shown).map(item), rows.length > shown ? h('button', { class: 'btn', onclick: () => { shown += 25; draw(); } }, 'Show more') : null);
    if (!rows.length) list.append(h('div', { class: 'empty' }, 'No questions match these filters.'));
  };
  const drawSel = () => selBar.replaceChildren(h('span', {}, `${selected.size} selected`),
    h('button', { class: 'btn sm primary', disabled: !selected.size, onclick: () => practise([...selected]) }, 'Create custom test from selected'),
    h('button', { class: 'btn sm', disabled: !selected.size, onclick: () => { selected.clear(); drawSel(); draw(); } }, 'Clear selection'));

  async function practise(ids) {
    const qs = ids.map((id) => state.qById[id]);
    const mcq = qs.filter((q) => q.kind === 'mcq'), desc = qs.filter((q) => q.kind === 'descriptive');
    const mode = await new Promise((res) => {
      const m = h('select', {}, h('option', { value: 'learning' }, 'Learning & practice'), h('option', { value: 'strict' }, 'Strict examination'));
      const mins = h('input', { type: 'number', min: 1, max: 240, value: Math.max(1, mcq.length + desc.reduce((s, q) => s + Math.round(q.marks * 1.6), 0)) });
      modal({ title: `Custom test · ${qs.length} question(s)`, body: h('div', {}, h('label', { class: 'f' }, 'Mode', m), h('label', { class: 'f' }, 'Duration (minutes)', mins)),
        actions: [{ label: 'Cancel', value: null }, { label: 'Continue', value: true, primary: true }] }).then((ok) => res(ok ? { mode: m.value, minutes: +mins.value || 10 } : null));
    });
    if (!mode) return;
    try {
      const paper = qs[0].paper;
      const spec = desc.length && !mcq.length && desc.length === 1 ? descriptiveSpec(paper, { mode: mode.mode, single: desc[0].id, minutes: mode.minutes })
        : mcq.length && !desc.length ? objectiveSpec(paper, { mode: mode.mode, ids, minutes: mode.minutes, title: `Custom test (${ids.length} questions)` })
        : { title: `Custom test (${ids.length} questions)`, kind: 'custom', paper, mode: mode.mode, minutes: mode.minutes, questionIds: ids, config: { negative: pattern().negative, part: 'mixed', attemptRequired: desc.length } };
      await launch(spec);
    } catch (e) { toast(e.message, 'err'); }
  }

  for (const el of Object.values(F)) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', debounce(() => { shown = 25; draw(); }, 150));
  main.replaceChildren(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Question bank'), h('p', {}, 'Filter, search, bookmark, add notes, and build your own tests. Labels show whether a question is a verified previous-year question or a practice question.')),
      h('button', { class: 'btn primary', disabled: !incorrect.length, onclick: () => practise(incorrect.slice(0, 40)) }, `Attempt my incorrect questions (${incorrect.length})`)),
    h('div', { class: 'card' }, h('div', { class: 'grid g4' }, F.q, F.paper, F.kind, F.topic, F.qtype, F.difficulty, F.marks, F.source, F.year, F.only), h('div', { class: 'row between', style: { marginTop: '10px' } }, count, selBar)),
    h('div', { style: { marginTop: '14px' } }, list));
  drawSel(); draw();
}
