// Administrator panel: questions, bulk upload, mock tests, exam pattern, AI settings, review queue.
import { api, state } from '../api/index.js';
import { h, toast, modal, confirmBox, paperName, shuffle } from '../util.js';
import { DEFAULT_PATTERN } from '../pattern.js';
import { pattern, loadSession } from '../app.js';

const DEFAULT_W = { 'Content accuracy': 25, 'Conceptual understanding': 20, 'Analytical depth': 15, 'Relevance to the question': 15, 'Structure and presentation': 10, 'Examples and current affairs': 10, 'Language and grammar': 5 };
const DEFAULT_EW = { 'Relevance and task fulfilment': 25, 'Content and ideas': 20, 'Organisation and coherence': 15, 'Grammar and accuracy': 15, 'Vocabulary and style': 10, 'Conciseness (word limit)': 10, 'Tone and format': 5 };

export async function adminView(main, [tab = 'questions']) {
  const tabs = [['questions', 'Questions'], ['review', 'Review queue'], ['bulk', 'Bulk upload'], ['tests', 'Mock tests'], ['pattern', 'Exam pattern'], ['ai', 'AI evaluation']];
  const body = h('div', {}, h('div', { class: 'empty' }, 'Loading…'));
  main.replaceChildren(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Admin panel'), h('p', {}, api.mode === 'local' ? 'Local demo: changes are stored in this browser only.' : 'Changes apply to all candidates.'))),
    h('div', { class: 'row', style: { marginBottom: '14px' } }, tabs.map(([k, l]) => h('a', { class: 'btn' + (k === tab ? ' primary' : ''), href: `#/admin/${k}` }, l))),
    body);
  const all = await api.adminQuestions();
  const refresh = async () => { await state.refreshQuestions(); adminView(main, [tab]); };
  ({ questions: questionsTab, review: reviewTab, bulk: bulkTab, tests: testsTab, pattern: patternTab, ai: aiTab }[tab] || questionsTab)(body, all, refresh);
}

// ---------------- question form ----------------
async function editQuestion(q, refresh) {
  q = q ? structuredClone(q) : { phase: 2, paper: 'ESI', kind: 'mcq', qtype: 'single', topic: '', subtopic: '', difficulty: 'medium', marks: 1, stem: '', options: ['', '', '', '', ''], answer: 0, source: 'practice', verified: false, status: 'published', key_points: [] };
  const f = {};
  const sel = (k, opts) => (f[k] = h('select', {}, opts.map((o) => (Array.isArray(o) ? h('option', { value: o[0], selected: String(q[k]) === String(o[0]) }, o[1]) : h('option', { value: o, selected: String(q[k]) === String(o) }, o)))));
  const inp = (k, type = 'text', extra = {}) => (f[k] = h('input', { type, value: q[k] ?? '', ...extra }));
  const area = (k, rows, val) => (f[k] = h('textarea', { rows, value: val ?? q[k] ?? '' }));
  sel('paper', [['ESI', 'ESI'], ['FM', 'F&M'], ['ENG', 'English'], ['INT', 'Interview']]);
  sel('kind', [['mcq', 'Objective (MCQ)'], ['descriptive', 'Descriptive'], ['interview', 'Interview']]);
  sel('difficulty', ['easy', 'medium', 'hard']); sel('source', [['practice', 'Practice question'], ['pyq', 'Previous year question'], ['ai', 'AI-generated practice']]);
  sel('status', [['published', 'Published'], ['review', 'In review'], ['draft', 'Draft']]);
  inp('qtype'); inp('topic'); inp('subtopic'); inp('marks', 'number', { step: '0.5', min: 0 }); inp('word_limit', 'number', { min: 0 }); inp('year', 'number', { min: 2000, max: 2100 });
  f.verified = h('input', { type: 'checkbox', checked: !!q.verified });
  area('stem', 4); area('passage', 4); area('options', 5, (q.options || []).join('\n'));
  f.answer = h('select', {}, [0, 1, 2, 3, 4, 5].map((i) => h('option', { value: i, selected: q.answer === i }, String.fromCharCode(65 + i))));
  area('explanation', 3); area('model_answer', 6); area('key_points', 4, (q.key_points || []).map((k) => `${k.point} | ${(k.keywords || []).join(', ')}`).join('\n'));
  const err = h('p', { style: { color: 'var(--bad)' } });
  const ok = await modal({ title: q.id ? 'Edit question' : 'Add question', wide: true, body: h('div', {},
    h('div', { class: 'grid g4' }, h('label', { class: 'f' }, 'Paper', f.paper), h('label', { class: 'f' }, 'Kind', f.kind), h('label', { class: 'f' }, 'Question type', f.qtype), h('label', { class: 'f' }, 'Difficulty', f.difficulty),
      h('label', { class: 'f' }, 'Topic', f.topic), h('label', { class: 'f' }, 'Subtopic', f.subtopic), h('label', { class: 'f' }, 'Marks', f.marks), h('label', { class: 'f' }, 'Word limit', f.word_limit),
      h('label', { class: 'f' }, 'Source', f.source), h('label', { class: 'f' }, 'Year (PYQ)', f.year), h('label', { class: 'f' }, 'Status', f.status), h('label', { class: 'check', style: { alignSelf: 'end' } }, f.verified, 'Verified previous-year question')),
    h('label', { class: 'f' }, 'Question statement', f.stem), h('label', { class: 'f' }, 'Passage (optional)', f.passage),
    h('div', { class: 'grid g2' }, h('label', { class: 'f' }, 'Options — one per line (MCQ)', f.options), h('div', {}, h('label', { class: 'f' }, 'Correct option (MCQ)', f.answer), h('label', { class: 'f' }, 'Explanation', f.explanation))),
    h('label', { class: 'f' }, 'Model answer / answer guidance', f.model_answer),
    h('label', { class: 'f' }, 'Key points — one per line: point | keyword1, keyword2', f.key_points), err),
    actions: [{ label: 'Cancel', value: false }, { label: 'Save', value: true, primary: true }] });
  if (!ok) return;
  const opts = f.options.value.split('\n').map((s) => s.trim()).filter(Boolean);
  const out = { ...q, paper: f.paper.value, kind: f.kind.value, qtype: f.qtype.value.trim() || 'single', topic: f.topic.value.trim(), subtopic: f.subtopic.value.trim(), difficulty: f.difficulty.value,
    marks: +f.marks.value || 0, word_limit: +f.word_limit.value || null, year: +f.year.value || null, source: f.source.value, verified: f.verified.checked && f.source.value === 'pyq', status: f.status.value,
    stem: f.stem.value.trim(), passage: f.passage.value.trim() || null, options: f.kind.value === 'mcq' ? opts : null, answer: f.kind.value === 'mcq' ? +f.answer.value : null,
    explanation: f.explanation.value.trim(), model_answer: f.model_answer.value.trim(), phase: f.paper.value === 'INT' ? 3 : 2,
    key_points: f.key_points.value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [p, k = ''] = l.split('|'); return { point: p.trim(), keywords: k.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean) }; }) };
  const problems = validate(out);
  if (problems.length) { toast(problems.join(' '), 'err'); return editQuestion(out, refresh); }
  try { await api.saveQuestion(out); toast('Question saved', 'ok'); refresh(); } catch (e) { toast(e.message, 'err'); }
}

function validate(q) {
  const p = [];
  if (!q.stem) p.push('Question statement is required.');
  if (!['ESI', 'FM', 'ENG', 'INT'].includes(q.paper)) p.push('Invalid paper.');
  if (q.kind === 'mcq') {
    if (!Array.isArray(q.options) || q.options.length < 4) p.push('An MCQ needs at least 4 options.');
    if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < (q.options?.length || 0))) p.push('Correct option is out of range.');
  }
  if (q.source === 'pyq' && q.verified && !q.year) p.push('A verified previous-year question needs a year.');
  return p;
}

function qRow(q, refresh, extra = []) {
  return h('div', { class: 'qitem' },
    h('div', { class: 'meta' }, h('span', { class: 'tag' }, q.paper), h('span', { class: 'tag grey' }, q.kind), h('span', { class: 'tag grey' }, q.topic || '—'), h('span', { class: 'tag grey' }, `${+q.marks} marks`),
      h('span', { class: 'tag ' + (q.status === 'published' ? 'ok' : 'ai') }, q.status), h('span', { class: 'tag ' + (q.source === 'pyq' && q.verified ? 'pyq' : q.source === 'ai' ? 'ai' : 'grey') }, q.source === 'pyq' ? (q.verified ? `PYQ ${q.year} ✓` : 'PYQ unverified') : q.source),
      q.code ? h('span', { class: 'small muted' }, q.code) : null),
    h('div', { class: 'stem' }, q.stem.slice(0, 300)),
    q.kind === 'mcq' && q.answer != null ? h('div', { class: 'small muted' }, `Answer: ${String.fromCharCode(65 + q.answer)} · ${(q.options || [])[q.answer] || ''}`) : null,
    h('div', { class: 'row', style: { marginTop: '8px' } }, ...extra,
      h('button', { class: 'btn sm', onclick: () => editQuestion(q, refresh) }, 'Edit'),
      h('button', { class: 'btn sm danger', onclick: async () => { if (await confirmBox('Delete question', 'Delete this question? Attempts that used it keep their scores but lose the question text.', 'Delete', true)) { try { await api.deleteQuestion(q.id); toast('Deleted'); refresh(); } catch (e) { toast(e.message, 'err'); } } } }, 'Delete')));
}

function questionsTab(body, all, refresh) {
  const search = h('input', { type: 'search', placeholder: 'Search…' });
  const paper = h('select', {}, h('option', { value: '' }, 'All papers'), ['ESI', 'FM', 'ENG', 'INT'].map((p) => h('option', { value: p }, p)));
  const kind = h('select', {}, h('option', { value: '' }, 'All kinds'), ['mcq', 'descriptive', 'interview'].map((p) => h('option', { value: p }, p)));
  const list = h('div', { class: 'qlist' }); let shown = 30;
  const draw = () => {
    const t = search.value.toLowerCase();
    const rows = all.filter((q) => (!paper.value || q.paper === paper.value) && (!kind.value || q.kind === kind.value) && (!t || (q.stem + q.topic + (q.code || '')).toLowerCase().includes(t)));
    list.replaceChildren(h('p', { class: 'muted' }, `${rows.length} questions`), ...rows.slice(0, shown).map((q) => qRow(q, refresh)), rows.length > shown ? h('button', { class: 'btn', onclick: () => { shown += 30; draw(); } }, 'Show more') : null);
  };
  [search, paper, kind].forEach((x) => x.addEventListener(x === search ? 'input' : 'change', () => { shown = 30; draw(); }));
  const by = (k) => all.reduce((m, q) => ((m[q[k]] = (m[q[k]] || 0) + 1), m), {});
  body.replaceChildren(
    h('div', { class: 'kpis' }, Object.entries(by('paper')).map(([k, v]) => h('div', { class: 'kpi' }, h('b', {}, v), h('span', {}, paperName(k)))),
      h('div', { class: 'kpi' }, h('b', {}, all.filter((q) => q.source === 'pyq' && q.verified).length), h('span', {}, 'verified PYQs'))),
    h('div', { class: 'card' }, h('div', { class: 'row between' }, h('div', { class: 'row' }, search, paper, kind), h('button', { class: 'btn primary', onclick: () => editQuestion(null, refresh) }, '+ Add question')), h('div', { style: { marginTop: '12px' } }, list)));
  draw();
}

function reviewTab(body, all, refresh) {
  const rows = all.filter((q) => q.status !== 'published');
  const gen = h('div');
  if (api.aiAvailable) {
    const paper = h('select', {}, h('option', { value: 'ESI' }, 'ESI'), h('option', { value: 'FM' }, 'F&M'));
    const topic = h('input', { type: 'text', placeholder: 'Topic, e.g. Monetary policy transmission' });
    const count = h('input', { type: 'number', min: 1, max: 10, value: 5 });
    gen.append(h('div', { class: 'card' }, h('h2', {}, 'Draft practice questions with AI'),
      h('p', { class: 'muted' }, 'Drafts are labelled "AI-generated practice" and land here for review. Check every fact and answer before publishing.'),
      h('div', { class: 'grid g3' }, h('label', { class: 'f' }, 'Paper', paper), h('label', { class: 'f' }, 'Topic', topic), h('label', { class: 'f' }, 'How many', count)),
      h('button', { class: 'btn primary', onclick: async (e) => {
        if (!topic.value.trim()) return toast('Enter a topic.');
        e.target.disabled = true; e.target.textContent = 'Generating…';
        try { const r = await api.ai({ action: 'generate_mcq', paper: paper.value, topic: topic.value.trim(), count: +count.value }); toast(`${r.created} draft(s) created`, 'ok'); refresh(); }
        catch (ex) { toast(ex.message, 'err'); } finally { e.target.disabled = false; e.target.textContent = 'Generate drafts'; }
      } }, 'Generate drafts')));
  }
  body.replaceChildren(gen, h('div', { class: 'card' }, h('h2', {}, `Awaiting review (${rows.length})`),
    rows.length ? h('div', { class: 'qlist' }, rows.map((q) => qRow(q, refresh, [h('button', { class: 'btn sm success', onclick: async () => {
      const p = validate(q); if (p.length) return toast(p.join(' '), 'err');
      try { await api.saveQuestion({ ...q, status: 'published' }); toast('Published', 'ok'); refresh(); } catch (e) { toast(e.message, 'err'); }
    } }, 'Approve & publish')]))) : h('div', { class: 'empty' }, 'Nothing to review.')));
}

// ---------------- bulk ----------------
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...data] = rows.filter((r) => r.some((x) => x.trim()));
  const keys = head.map((x) => x.trim().toLowerCase());
  return data.map((r) => {
    const o = Object.fromEntries(keys.map((k, i) => [k, (r[i] || '').trim()]));
    const options = ['opta', 'optb', 'optc', 'optd', 'opte', 'optf'].map((k) => o[k]).filter(Boolean);
    return { paper: o.paper, kind: o.kind || (options.length ? 'mcq' : 'descriptive'), qtype: o.qtype || 'single', topic: o.topic, subtopic: o.subtopic || '', difficulty: o.difficulty || 'medium',
      marks: +o.marks || 1, word_limit: +o.word_limit || null, stem: o.stem, passage: o.passage || null, options: options.length ? options : null,
      answer: o.answer ? 'ABCDEF'.indexOf(o.answer.toUpperCase()) : null, explanation: o.explanation || '', model_answer: o.model_answer || '',
      source: o.source || 'practice', year: +o.year || null, verified: /^(1|true|yes)$/i.test(o.verified || ''), status: o.status || 'review', key_points: [] };
  });
}
function bulkTab(body, all, refresh) {
  const ta = h('textarea', { rows: 10, placeholder: 'Paste JSON (array of questions) or CSV here, or choose a file.' });
  const file = h('input', { type: 'file', accept: '.json,.csv,text/csv,application/json' });
  file.addEventListener('change', async () => { if (file.files[0]) ta.value = await file.files[0].text(); });
  const out = h('div');
  const sample = 'paper,kind,qtype,topic,difficulty,marks,stem,optA,optB,optC,optD,optE,answer,explanation,source,year,verified,status\nESI,mcq,single,Inflation,easy,1,"Which index is used for India\'s inflation target?",WPI,CPI-Combined,CPI-IW,GDP deflator,Core CPI,B,"The target is defined on CPI-Combined.",practice,,,review';
  body.replaceChildren(h('div', { class: 'card' }, h('h2', {}, 'Bulk upload'),
    h('p', { class: 'muted' }, 'CSV columns: paper, kind, qtype, topic, subtopic, difficulty, marks, word_limit, stem, passage, optA–optF, answer (A–F), explanation, model_answer, source (practice/pyq/ai), year, verified, status. JSON: an array of objects with the same field names (options as an array, answer as a 0-based number). Imported questions default to "review".'),
    h('details', {}, h('summary', {}, 'CSV example'), h('pre', { class: 'answer-box' }, sample)),
    h('div', { class: 'row', style: { margin: '10px 0' } }, file), ta,
    h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn primary', onclick: async () => {
      let items;
      try { const t = ta.value.trim(); items = t.startsWith('[') ? JSON.parse(t) : parseCSV(t); } catch (e) { return out.replaceChildren(h('p', { class: 'notice' }, 'Could not read the data: ' + e.message)); }
      const bad = []; const good = [];
      items.forEach((q, i) => { const full = { phase: q.paper === 'INT' ? 3 : 2, status: 'review', source: 'practice', difficulty: 'medium', key_points: [], ...q }; const p = validate(full); p.length ? bad.push(`Row ${i + 1}: ${p.join(' ')}`) : good.push(full); });
      if (!(await confirmBox('Import questions', `${good.length} valid, ${bad.length} with problems. Import the valid ones?`, 'Import'))) return;
      let n = 0;
      for (const q of good) { try { await api.saveQuestion(q); n++; } catch (e) { bad.push(`${q.stem.slice(0, 40)}…: ${e.message}`); } }
      out.replaceChildren(h('p', { class: 'notice info' }, `${n} imported.`), bad.length ? h('ul', { class: 'small' }, bad.map((b) => h('li', {}, b))) : null);
      await state.refreshQuestions();
    } }, 'Validate & import')), out));
}

// ---------------- tests ----------------
async function testsTab(body, all, refresh) {
  const tests = await api.tests();
  const title = h('input', { type: 'text', placeholder: 'e.g. ESI Weekly Test 3' });
  const paper = h('select', {}, ['ESI', 'FM', 'ENG'].map((p) => h('option', { value: p }, paperName(p))));
  const part = h('select', {}, h('option', { value: 'objective' }, 'Objective'), h('option', { value: 'descriptive' }, 'Descriptive'));
  const minutes = h('input', { type: 'number', min: 1, max: 240, value: 30 });
  const n = h('input', { type: 'number', min: 1, max: 100, value: 30 });
  const req = h('input', { type: 'number', min: 1, max: 20, value: 4 });
  body.replaceChildren(
    h('div', { class: 'card' }, h('h2', {}, 'Create a fixed mock test'),
      h('p', { class: 'muted' }, 'Questions are picked at random from published questions and then fixed, so every candidate gets the same paper.'),
      h('div', { class: 'grid g3' }, h('label', { class: 'f' }, 'Title', title), h('label', { class: 'f' }, 'Paper', paper), h('label', { class: 'f' }, 'Part', part),
        h('label', { class: 'f' }, 'Duration (minutes)', minutes), h('label', { class: 'f' }, 'Number of questions', n), h('label', { class: 'f' }, 'Descriptive: answers required', req)),
      h('button', { class: 'btn primary', onclick: async () => {
        if (!title.value.trim()) return toast('Give the test a title.');
        const kind = part.value === 'objective' ? 'mcq' : 'descriptive';
        const pool = all.filter((q) => q.paper === paper.value && q.kind === kind && q.status === 'published');
        if (pool.length < +n.value) return toast(`Only ${pool.length} published questions available.`, 'err');
        const ids = shuffle(pool).slice(0, +n.value).map((q) => q.id);
        try { await api.saveTest({ title: title.value.trim(), kind: 'paper', config: { paper: paper.value, part: part.value, minutes: +minutes.value, questionIds: ids, attemptRequired: kind === 'descriptive' ? +req.value : undefined } }); toast('Test created', 'ok'); refresh(); }
        catch (e) { toast(e.message, 'err'); }
      } }, 'Create test')),
    h('div', { class: 'card' }, h('h2', {}, 'Existing tests'), tests.length ? h('div', { class: 'qlist' }, tests.map((t) => h('div', { class: 'qitem row between' },
      h('div', {}, h('b', {}, t.title), h('br'), h('span', { class: 'small muted' }, `${t.config.paper} · ${t.config.part} · ${t.config.questionIds.length} questions · ${t.config.minutes} min`)),
      h('button', { class: 'btn sm danger', onclick: async () => { if (await confirmBox('Delete test', `Delete "${t.title}"?`, 'Delete', true)) { await api.deleteTest(t.id); refresh(); } } }, 'Delete')))) : h('div', { class: 'empty' }, 'No fixed tests yet. Candidates can still take auto-generated mocks.')));
}

// ---------------- pattern ----------------
function patternTab(body) {
  const P = pattern();
  const num = (v, step = 1) => h('input', { type: 'number', value: v, step, min: 0 });
  const F = { notification: h('input', { type: 'text', value: P.notification }), negative: num(P.negative, 0.05), interview: num(P.interviewMarks) };
  const paperRows = ['ESI', 'FM'].map((k) => {
    const o = P.papers[k].objective, d = P.papers[k].descriptive;
    const f = { om: num(o.minutes), oq: num(o.questions), o1: num(o.oneMark), o2: num(o.twoMark), dm: num(d.minutes), s15: num(d.shown[15]), s10: num(d.shown[10]), a15: num(d.attempt[15]), a10: num(d.attempt[10]), w15: num(d.words[15]), w10: num(d.words[10]) };
    return { k, f, el: h('div', { class: 'card' }, h('h3', {}, paperName(k)), h('div', { class: 'grid g4' },
      h('label', { class: 'f' }, 'Objective minutes', f.om), h('label', { class: 'f' }, 'Objective questions', f.oq), h('label', { class: 'f' }, '1-mark questions', f.o1), h('label', { class: 'f' }, '2-mark questions', f.o2),
      h('label', { class: 'f' }, 'Descriptive minutes', f.dm), h('label', { class: 'f' }, '15-mark shown', f.s15), h('label', { class: 'f' }, '10-mark shown', f.s10), h('label', { class: 'f' }, '15-mark to attempt', f.a15),
      h('label', { class: 'f' }, '10-mark to attempt', f.a10), h('label', { class: 'f' }, 'Words for 15 marks', f.w15), h('label', { class: 'f' }, 'Words for 10 marks', f.w10))) };
  });
  const eng = P.papers.ENG.descriptive;
  const engF = { m: num(eng.minutes), sections: eng.sections.map((s) => ({ s, marks: num(s.marks), shown: num(s.shown) })) };
  body.replaceChildren(
    h('div', { class: 'card' }, h('h2', {}, 'Examination pattern'), h('p', { class: 'muted' }, 'Update these when a new official notification is released. Changes apply to tests started afterwards.'),
      h('div', { class: 'grid g3' }, h('label', { class: 'f' }, 'Notification label', F.notification), h('label', { class: 'f' }, 'Negative marking (fraction of marks)', F.negative), h('label', { class: 'f' }, 'Interview marks', F.interview))),
    ...paperRows.map((r) => r.el),
    h('div', { class: 'card' }, h('h3', {}, paperName('ENG')), h('div', { class: 'grid g4' }, h('label', { class: 'f' }, 'Minutes', engF.m),
      ...engF.sections.flatMap((x) => [h('label', { class: 'f' }, `${x.s.label} marks`, x.marks), h('label', { class: 'f' }, `${x.s.label} options shown`, x.shown)]))),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', onclick: async () => {
        const exam_config = { notification: F.notification.value, negative: +F.negative.value, interviewMarks: +F.interview.value, papers: {} };
        for (const { k, f } of paperRows) {
          exam_config.papers[k] = { objective: { minutes: +f.om.value, questions: +f.oq.value, oneMark: +f.o1.value, twoMark: +f.o2.value, marks: +f.o1.value + 2 * +f.o2.value },
            descriptive: { minutes: +f.dm.value, shown: { 15: +f.s15.value, 10: +f.s10.value }, attempt: { 15: +f.a15.value, 10: +f.a10.value }, marks: 15 * +f.a15.value + 10 * +f.a10.value, words: { 15: +f.w15.value, 10: +f.w10.value } } };
        }
        exam_config.papers.ENG = { descriptive: { minutes: +engF.m.value, marks: engF.sections.reduce((s, x) => s + +x.marks.value, 0), sections: engF.sections.map((x) => ({ ...x.s, marks: +x.marks.value, shown: +x.shown.value })) } };
        try { await api.saveAppSettings({ exam_config, ai_config: state.settings.ai_config || {} }); await loadSession(); toast('Pattern saved', 'ok'); } catch (e) { toast(e.message, 'err'); }
      } }, 'Save pattern'),
      h('button', { class: 'btn', onclick: async () => { if (await confirmBox('Reset pattern', 'Restore the default pattern?', 'Reset')) { await api.saveAppSettings({ exam_config: {}, ai_config: state.settings.ai_config || {} }); await loadSession(); patternTab(body); toast('Reset to defaults'); } } }, 'Reset to default')),
    h('p', { class: 'small muted' }, `Default: notification ${DEFAULT_PATTERN.notification}.`));
}

// ---------------- AI ----------------
function aiTab(body) {
  const cfg = state.settings.ai_config || {};
  const enabled = h('input', { type: 'checkbox', checked: cfg.enabled !== false });
  const limit = h('input', { type: 'number', min: 1, max: 500, value: cfg.dailyLimit ?? 40 });
  const wInputs = (w) => Object.entries(w).map(([k, v]) => ({ k, el: h('input', { type: 'number', min: 0, max: 100, value: v }) }));
  const W1 = wInputs(cfg.weights || DEFAULT_W), W2 = wInputs(cfg.englishWeights || DEFAULT_EW);
  const sum = (W) => W.reduce((s, x) => s + (+x.el.value || 0), 0);
  const block = (title, W) => h('div', { class: 'card' }, h('h3', {}, title), h('div', { class: 'grid g2' }, W.map((x) => h('label', { class: 'f' }, `${x.k} (%)`, x.el))));
  body.replaceChildren(
    h('div', { class: 'card' }, h('h2', {}, 'AI evaluation settings'),
      h('p', { class: 'muted' }, 'These are practice-evaluation weights, not official RBI marking criteria. The Gemini key is stored as a server secret, never here.'),
      !api.aiAvailable ? h('p', { class: 'notice' }, 'AI runs only with the Supabase backend. Settings saved here are used once it is connected.') : null,
      h('label', { class: 'check' }, enabled, 'AI features enabled for candidates'),
      h('label', { class: 'f', style: { maxWidth: '260px', marginTop: '10px' } }, 'Daily AI requests per candidate', limit)),
    block('ESI / F&M descriptive weights (must total 100)', W1),
    block('English writing weights (must total 100)', W2),
    h('button', { class: 'btn primary', onclick: async () => {
      if (sum(W1) !== 100 || sum(W2) !== 100) return toast(`Weights must total 100 (currently ${sum(W1)} and ${sum(W2)}).`, 'err');
      const ai_config = { enabled: enabled.checked, dailyLimit: +limit.value, weights: Object.fromEntries(W1.map((x) => [x.k, +x.el.value])), englishWeights: Object.fromEntries(W2.map((x) => [x.k, +x.el.value])) };
      try { await api.saveAppSettings({ exam_config: state.settings.exam_config || {}, ai_config }); await loadSession(); toast('AI settings saved', 'ok'); } catch (e) { toast(e.message, 'err'); }
    } }, 'Save AI settings'));
}
