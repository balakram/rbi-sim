// CBT examination workspace: instructions, objective + descriptive questions, palette, timer, autosave, submission.
import { api, state } from '../api/index.js';
import { $, $$, h, clock, toast, modal, confirmBox, words, paperName, sanitize, round } from '../util.js';
import { go, showShell } from '../app.js';
import { MODES } from '../pattern.js';
import { coverage } from '../scoring.js';
import { evaluationPanel } from './evaluation.js';

let W = null; // active workspace
export const examActive = () => !!W;
export const activeExamId = () => W?.a.id;

const candidate = () => state.profile?.full_name || (api.mode === 'local' ? 'Guest candidate' : state.user?.email) || 'Candidate';
const DRAFT = (id) => `rbisim.draft.${id}`;
const readDraft = (id) => { try { return JSON.parse(localStorage.getItem(DRAFT(id))) || null; } catch { return null; } };
const writeDraft = (id, d) => { try { localStorage.setItem(DRAFT(id), JSON.stringify(d)); } catch { /* full */ } };

function showExamScreen() { $('#shell').hidden = true; const ex = $('#exam'); ex.hidden = false; return ex; }

// ======================= INSTRUCTIONS (before the clock starts) =======================
export function launch(spec, { partLabel = '' } = {}) {
  return new Promise((resolve) => {
    const ex = showExamScreen();
    document.title = 'Instructions — ' + spec.title;
    const qs = spec.questionIds.map((id) => state.qById[id]);
    const mcq = qs.filter((q) => q.kind === 'mcq');
    const marks = mcq.reduce((s, q) => s + +q.marks, 0);
    const neg = spec.config?.negative ?? 0.25;
    const agree = h('input', { type: 'checkbox' });
    const start = h('button', { class: 'btn primary', disabled: true }, 'I am ready to begin');
    agree.addEventListener('change', () => (start.disabled = !agree.checked));
    const cancel = () => { showShell(); resolve(null); };
    start.addEventListener('click', async () => {
      start.disabled = true; start.textContent = 'Starting…';
      try {
        const t0 = Date.now();
        const a = await api.startAttempt(spec);
        sessionStorage.setItem('rbisim.offset.' + a.id, String(Date.parse(a.started_at) - Math.round((t0 + Date.now()) / 2)));
        resolve(a);
        go('#/exam/' + a.id);
      } catch (e) { toast(e.message, 'err'); start.disabled = false; start.textContent = 'I am ready to begin'; }
    });
    const legend = [['', 'You have not visited the question yet.'], ['na', 'You have not answered the question.'], ['ans', 'You have answered the question.'],
      ['mk', 'Not answered, marked for review.'], ['amk', 'Answered and marked for review — it WILL be considered for evaluation.']];
    ex.replaceChildren(
      h('div', { class: 'ex-head' }, h('div', { class: 'title' }, h('b', {}, spec.title), h('small', {}, `${paperName(spec.paper)}${partLabel ? ' · ' + partLabel : ''}`)),
        h('div', { class: 'cand' }, 'Candidate: ', h('b', {}, candidate()))),
      h('div', { class: 'instr' },
        h('h1', {}, 'General instructions'),
        h('p', { class: 'notice info' }, h('b', {}, MODES[spec.mode].label + ': '), MODES[spec.mode].desc),
        h('table', { class: 't' }, h('tbody', {},
          h('tr', {}, h('th', {}, 'Duration'), h('td', {}, `${spec.minutes} minutes`)),
          h('tr', {}, h('th', {}, 'Questions'), h('td', {}, `${qs.length}${spec.config.sections ? ` — ${spec.config.sections.map((s) => s.label).join('; ')}` : ''}`)),
          mcq.length ? h('tr', {}, h('th', {}, 'Objective marks'), h('td', {}, `${marks} marks. One-fourth (${neg}) of the marks of a question is deducted for each wrong answer. Unanswered questions carry no penalty.`)) : null,
          spec.config.attemptRequired && spec.kind !== 'objective' ? h('tr', {}, h('th', {}, 'Descriptive'), h('td', {}, `Answer ${spec.config.attemptRequired} question(s). If you answer more, only the first ${spec.config.attemptRequired} answered (in question order) are evaluated.`)) : null)),
        h('ol', {},
          h('li', {}, 'The clock is set on the server and starts when you press "I am ready to begin". The timer at the top shows the time left. When it reaches zero, your answers are submitted automatically.'),
          h('li', {}, 'Your answers are saved automatically every few seconds and on this device after every change, so a closed tab or lost connection can be recovered by reopening the attempt.'),
          h('li', {}, 'Use the question palette on the right to jump to any question. Its colours show the status of each question:'),
        ),
        h('div', { class: 'grid g2', style: { margin: '8px 0 16px' } }, legend.map(([c, t]) => h('div', { class: 'row' }, h('span', { class: `pq leg ${c}` }, '1'), h('span', { class: 'small' }, t)))),
        h('ol', { start: 4 },
          h('li', {}, 'Objective questions: click an option to answer (it is saved immediately). "Clear Response" removes it. "Mark for Review & Next" flags a question to revisit.'),
          h('li', {}, 'Descriptive questions: type your answer in the box. A live word and character count is shown with the suggested word limit.'),
          spec.mode === 'strict' ? h('li', {}, 'Strict mode: pasting text into answers is blocked; answers, explanations, model answers and AI feedback stay hidden until you submit.') : h('li', {}, 'Learning mode: you can check objective answers, see the key-point checklist and model answer, and request AI feedback as you go.'),
          h('li', {}, 'Leaving the page shows a warning. Switching tabs is noted in strict mode.'),
        ),
        h('p', { class: 'notice' }, h('b', {}, 'What a browser can and cannot enforce: '), 'this simulator can warn before you leave, block paste, note tab switches and submit on time. It cannot stop screenshots, other devices or notes on your desk — practise honestly to get a true picture of your preparation.'),
        h('label', { class: 'check' }, agree, h('span', {}, 'I have read and understood the instructions. I agree to attempt this test under the stated conditions.')),
        h('div', { class: 'row', style: { marginTop: '16px' } }, h('button', { class: 'btn', onclick: cancel }, 'Cancel'), start)),
    );
  });
}

// ======================= WORKSPACE =======================
export async function openExam(id) {
  if (W && W.a.id === id) return;
  if (W) teardown();
  const ex = showExamScreen();
  ex.replaceChildren(h('div', { class: 'empty' }, 'Opening examination…'));
  const a = await api.attempt(id).catch(() => null);
  if (!a) { toast('Attempt not found', 'err'); showShell(); return go('#/'); }
  if (a.status === 'submitted') { showShell(); return go('#/result/' + id); }
  const qs = a.question_ids.map((q) => state.qById[q]).filter(Boolean);
  if (qs.length !== a.question_ids.length) await state.refreshQuestions();
  const questions = a.question_ids.map((q) => state.qById[q]).filter(Boolean);
  const rows = await api.responses(id);
  const resp = {};
  for (const q of questions) resp[q.id] = { answer: null, text_answer: '', marked: false, visited: false, time_spent: 0, word_count: 0 };
  for (const r of rows) Object.assign(resp[r.question_id] ||= {}, { answer: r.answer, text_answer: r.text_answer || '', marked: r.marked, visited: r.visited, time_spent: r.time_spent || 0, word_count: r.word_count || 0, updated_at: r.updated_at });

  W = {
    a, qs: questions, resp, dirty: new Set(), cur: 0, qStart: Date.now(), html: {}, sol: {}, tabSwitches: 0,
    offset: +(sessionStorage.getItem('rbisim.offset.' + id) || 0), timers: [], saving: false, lastSaved: null, saveErr: false, submitting: false,
    fontSize: +(localStorage.getItem('rbisim.examFont') || 16),
  };
  // draft recovery from this device
  const d = readDraft(id);
  if (d?.resp) {
    let recovered = 0;
    for (const [qid, r] of Object.entries(d.resp)) {
      const srv = W.resp[qid]; if (!srv) continue;
      const newer = !srv.updated_at || (r._t && r._t > Date.parse(srv.updated_at));
      if (newer && (r.text_answer !== srv.text_answer || r.answer !== srv.answer || r.marked !== srv.marked)) { Object.assign(srv, r); W.dirty.add(qid); recovered++; }
    }
    W.html = d.html || {};
    W.tabSwitches = d.tabSwitches || 0;
    if (recovered) toast(`Recovered ${recovered} unsaved answer(s) from this device.`, 'ok');
  }
  const firstOpen = W.qs.findIndex((q) => !W.resp[q.id].visited);
  W.cur = d?.cur ?? (firstOpen > 0 ? firstOpen : 0);
  if (remaining() <= 0) { await finish(true); return; }
  render();
  W.timers.push(setInterval(tick, 500), setInterval(() => flush(), 5000));
  W.onUnload = (e) => { if (W) { persistLocal(); e.preventDefault(); e.returnValue = ''; } };
  W.onVis = () => {
    if (!W) return;
    if (document.hidden) { if (W.a.mode === 'strict') { W.tabSwitches++; persistLocal(); } flush(); }
    else if (W.a.mode === 'strict' && W.tabSwitches) toast(`You left the examination window (${W.tabSwitches} time${W.tabSwitches > 1 ? 's' : ''}). This is recorded on this device.`);
  };
  window.addEventListener('beforeunload', W.onUnload);
  document.addEventListener('visibilitychange', W.onVis);
}

function teardown() {
  if (!W) return;
  W.timers.forEach(clearInterval);
  window.removeEventListener('beforeunload', W.onUnload);
  document.removeEventListener('visibilitychange', W.onVis);
  W = null;
}

const remaining = () => (Date.parse(W.a.ends_at) - (Date.now() + W.offset)) / 1000;
const q = () => W.qs[W.cur];
const status = (r) => (!r.visited ? '' : r.answer != null || (r.text_answer || '').trim() ? (r.marked ? 'amk' : 'ans') : r.marked ? 'mk' : 'na');
const answered = (r) => r.answer != null || !!(r.text_answer || '').trim();

function tick() {
  if (!W) return;
  const left = remaining();
  const t = $('#exTimer');
  if (t) { t.textContent = clock(left); t.classList.toggle('low', left <= 300); }
  const tq = $('#exQTime');
  if (tq) tq.textContent = clock(W.resp[q().id].time_spent + (Date.now() - W.qStart) / 1000);
  if (left <= 0 && !W.submitting) finish(true);
}

function persistLocal() {
  if (!W) return;
  const r = {};
  for (const [k, v] of Object.entries(W.resp)) r[k] = { answer: v.answer, text_answer: v.text_answer, marked: v.marked, visited: v.visited, time_spent: v.time_spent, word_count: v.word_count, _t: v._t || 0 };
  writeDraft(W.a.id, { resp: r, html: W.html, cur: W.cur, tabSwitches: W.tabSwitches, at: Date.now() });
}

function touch(qid, patch) {
  Object.assign(W.resp[qid], patch, { _t: Date.now() });
  W.dirty.add(qid);
  persistLocal();
  setSaved('saving');
}

async function flush() {
  if (!W || W.saving || !W.dirty.size) return;
  W.saving = true;
  const ids = [...W.dirty]; W.dirty.clear();
  const list = ids.map((id) => { const r = W.resp[id]; return { question_id: id, answer: r.answer, text_answer: r.text_answer, marked: r.marked, visited: r.visited, time_spent: Math.round(r.time_spent), word_count: r.word_count }; });
  try { await api.saveResponses(W.a.id, list); W.lastSaved = new Date(); W.saveErr = false; setSaved('ok'); }
  catch (e) {
    if (!W) return;
    ids.forEach((i) => W.dirty.add(i)); W.saveErr = true; setSaved('err', e.message);
  } finally { if (W) W.saving = false; }
}

function setSaved(kind, msg) {
  const el = $('#exSaved'); if (!el) return;
  el.className = 'saved-ind ' + kind;
  el.textContent = kind === 'saving' ? 'Saving…' : kind === 'ok' ? `All answers saved ${W.lastSaved?.toLocaleTimeString('en-IN')}` : `Not yet saved to server — kept on this device (${msg || 'offline'})`;
}

function leaveQuestion() {
  const r = W.resp[q().id];
  const add = (Date.now() - W.qStart) / 1000;
  if (add > 0.5) touch(q().id, { time_spent: r.time_spent + add });
  W.qStart = Date.now();
}
function goTo(i) {
  if (i < 0 || i >= W.qs.length) return;
  leaveQuestion();
  W.cur = i;
  if (!W.resp[q().id].visited) touch(q().id, { visited: true });
  renderQuestion(); renderPalette();
  persistLocal();
}

// ---------------- render ----------------
function render() {
  const ex = $('#exam');
  document.title = W.a.title;
  ex.style.setProperty('--exam-size', W.fontSize + 'px');
  if (!W.resp[q().id].visited) touch(q().id, { visited: true });
  const sess = W.a.config?.session;
  ex.replaceChildren(
    h('div', { class: 'ex-head' },
      h('div', { class: 'title' }, h('b', {}, W.a.title), h('small', {}, `${paperName(W.a.paper)}${sess ? ` · Part ${sess.index + 1} of ${sess.total}` : ''}`)),
      h('div', { class: 'cand' }, 'Candidate', h('br'), h('b', {}, candidate())),
      h('div', { class: 'timer', id: 'exTimer', title: 'Time left' }, clock(remaining())),
      h('button', { class: 'btn', onclick: () => submitDialog() }, 'Submit')),
    h('div', { class: 'ex-sub' },
      h('span', { class: 'sec', id: 'exSection' }),
      h('span', { class: 'saved-ind ok', id: 'exSaved' }, 'Answers are saved automatically'),
      h('span', { class: 'row' },
        h('span', { class: 'tag ' + (W.a.mode === 'strict' ? 'grey' : '') }, MODES[W.a.mode].label),
        h('button', { class: 'btn sm', title: 'Smaller text', onclick: () => font(-1) }, 'A−'),
        h('button', { class: 'btn sm', title: 'Larger text', onclick: () => font(1) }, 'A+'),
        document.fullscreenEnabled ? h('button', { class: 'btn sm', onclick: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})) }, 'Full screen') : null)),
    h('div', { class: 'ex-body' },
      h('section', { class: 'ex-q', id: 'exQ' }),
      h('aside', { class: 'ex-side' },
        h('div', { class: 'ex-profile' }, h('div', { class: 'avatar' }, candidate().slice(0, 1).toUpperCase()), h('div', {}, h('b', {}, candidate()), h('br'), h('small', {}, paperName(W.a.paper)))),
        h('div', { class: 'ex-legend', id: 'exLegend' }),
        h('div', { class: 'ex-pal-head' }, 'Question palette'),
        h('div', { class: 'palette', id: 'exPalette' }),
        h('div', { class: 'ex-side-foot' },
          h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: paperModal }, 'Question paper'), h('button', { class: 'btn sm', onclick: instructionsModal }, 'Instructions')),
          h('button', { class: 'btn primary', onclick: () => submitDialog() }, 'Submit examination')))),
  );
  renderQuestion(); renderPalette(); tick();
}

function font(d) { W.fontSize = Math.min(24, Math.max(13, W.fontSize + d)); localStorage.setItem('rbisim.examFont', W.fontSize); $('#exam').style.setProperty('--exam-size', W.fontSize + 'px'); }

function sectionOf(qid) { return (W.a.config?.sections || []).find((s) => s.ids.includes(qid)); }

function renderPalette() {
  const pal = $('#exPalette');
  const items = [];
  const secs = W.a.config?.sections;
  W.qs.forEach((qq, i) => {
    if (secs) { const s = secs.find((x) => x.ids[0] === qq.id); if (s) items.push(h('div', { class: 'small', style: { gridColumn: '1 / -1', fontWeight: 600, marginTop: i ? '6px' : 0 } }, s.label)); }
    items.push(h('button', { class: `pq ${status(W.resp[qq.id])}${i === W.cur ? ' cur' : ''}`, title: `Question ${i + 1}`, onclick: () => goTo(i) }, String(i + 1)));
  });
  pal.replaceChildren(...items);
  const c = { '': 0, na: 0, ans: 0, mk: 0, amk: 0 };
  W.qs.forEach((qq) => c[status(W.resp[qq.id])]++);
  $('#exLegend').replaceChildren(
    ...[['ans', 'Answered'], ['na', 'Not answered'], ['', 'Not visited'], ['mk', 'Marked for review'], ['amk', 'Answered & marked']].map(([k, l]) =>
      h('div', {}, h('span', { class: `pq leg ${k}` }, String(c[k])), l)));
  if (secs) {
    const s = sectionOf(q().id);
    const done = secs.map((x) => `${x.ids.filter((id) => answered(W.resp[id])).length}/${x.choose}`);
    $('#exSection').textContent = `${s ? s.label : ''} · Answered vs required: ${done.join(' · ')}`;
  } else $('#exSection').textContent = `Question ${W.cur + 1} of ${W.qs.length}`;
}

function renderQuestion() {
  const qq = q(), r = W.resp[qq.id];
  const box = $('#exQ');
  const isMcq = qq.kind === 'mcq';
  const neg = W.a.config?.negative ?? 0.25;
  const head = h('div', { class: 'ex-qhead' },
    h('b', {}, `Question ${W.cur + 1}`),
    h('span', { class: 'row small' },
      isMcq ? h('span', {}, `Marks: +${+qq.marks} / −${round(neg * qq.marks, 2)}`) : h('span', {}, `Marks: ${+qq.marks}${qq.word_limit ? ` · Suggested length: ${qq.word_limit} words` : ''}`),
      h('span', { class: 'tag grey' }, qq.qtype),
      h('span', {}, 'Time on question: ', h('b', { id: 'exQTime' }, '00:00'))));
  const body = h('div', { class: 'ex-qbody' });
  if (qq.passage) body.append(h('div', { class: 'ex-passage' }, qq.passage));
  body.append(h('div', { class: 'ex-stem' }, qq.stem));

  if (isMcq) {
    const opts = h('div', { class: 'opts', role: 'radiogroup' });
    qq.options.forEach((o, i) => {
      const inp = h('input', { type: 'radio', name: 'opt', value: i, checked: r.answer === i });
      const lab = h('label', { class: 'opt' + (r.answer === i ? ' sel' : '') }, inp, h('span', {}, `${String.fromCharCode(65 + i)}. ${o}`));
      inp.addEventListener('change', () => { touch(qq.id, { answer: i }); $$('.opt', opts).forEach((x, k) => x.classList.toggle('sel', k === i)); renderPalette(); });
      opts.append(lab);
    });
    body.append(opts);
    if (W.a.mode === 'learning') {
      const fb = h('div', { style: { marginTop: '12px' } });
      body.append(h('button', { class: 'btn sm', style: { marginTop: '12px' }, onclick: async () => {
        try {
          const s = W.sol[qq.id] ||= await api.practiceSolution(qq.id);
          $$('.opt', opts).forEach((x, k) => { x.style.borderColor = k === s.answer ? 'var(--ok)' : (k === r.answer ? 'var(--bad)' : ''); });
          fb.replaceChildren(h('div', { class: 'notice info' }, h('b', {}, r.answer === s.answer ? 'Correct. ' : `Answer: ${String.fromCharCode(65 + s.answer)}. `), s.explanation || ''));
        } catch (e) { toast(e.message, 'err'); }
      } }, 'Check answer'), fb);
    }
  } else body.append(editor(qq, r));

  const foot = h('div', { class: 'ex-foot' },
    h('button', { class: 'btn review', onclick: () => { touch(qq.id, { marked: true }); renderPalette(); goTo(Math.min(W.qs.length - 1, W.cur + 1)); if (W.cur === W.qs.length - 1) renderPalette(); } }, 'Mark for Review & Next'),
    h('button', { class: 'btn', onclick: async () => {
      if (!isMcq && (r.text_answer || '').trim() && !(await confirmBox('Clear answer', 'Delete everything typed for this question?', 'Clear', true))) return;
      touch(qq.id, { answer: null, text_answer: '', word_count: 0, marked: false }); delete W.html[qq.id]; renderQuestion(); renderPalette();
    } }, isMcq ? 'Clear Response' : 'Clear Answer'),
    h('span', { class: 'spacer' }),
    h('button', { class: 'btn', disabled: W.cur === 0, onclick: () => goTo(W.cur - 1) }, '‹ Previous'),
    h('button', { class: 'btn save', onclick: () => { if (r.marked && answered(r)) touch(qq.id, { marked: false }); flush(); if (W.cur < W.qs.length - 1) goTo(W.cur + 1); else { renderPalette(); toast('This is the last question. Use the palette to review, or Submit.'); } } }, 'Save & Next ›'));
  box.replaceChildren(head, body, foot);
  W.qStart = Date.now();
}

function editor(qq, r) {
  const learning = W.a.mode === 'learning';
  const limit = qq.word_limit || 0;
  const wc = h('b'), cc = h('b');
  const status = h('div', { class: 'ed-status' }, h('span', {}, 'Words: ', wc, limit ? ` / ${limit}` : ''), h('span', {}, 'Characters: ', cc),
    h('span', {}, learning ? 'Formatting available in learning mode' : 'Plain text, as in the online exam'));
  const update = (text) => {
    const n = words(text);
    wc.textContent = n; cc.textContent = text.length;
    wc.className = limit && n > limit * 1.2 ? 'over' : '';
  };
  let ed;
  if (learning) {
    ed = h('div', { class: 'editor', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Your answer', spellcheck: 'true' });
    ed.innerHTML = W.html[qq.id] ? sanitize(W.html[qq.id]) : '';
    if (!W.html[qq.id] && r.text_answer) ed.innerText = r.text_answer;
    const onInput = () => { const text = ed.innerText.replace(/ /g, ' '); W.html[qq.id] = sanitize(ed.innerHTML); touch(qq.id, { text_answer: text, word_count: words(text) }); update(text); renderPaletteSoon(); };
    ed.addEventListener('input', onInput);
    ed.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
    const cmd = (c, label, title) => h('button', { class: 'btn sm', type: 'button', title, onmousedown: (e) => { e.preventDefault(); document.execCommand(c); onInput(); } }, label);
    const tools = h('div', { class: 'ed-toolbar' }, cmd('bold', 'B', 'Bold'), cmd('italic', 'I', 'Italic'), cmd('underline', 'U', 'Underline'), cmd('insertUnorderedList', '• List', 'Bulleted list'), cmd('insertOrderedList', '1. List', 'Numbered list'));
    update(r.text_answer || '');
    const extras = h('div');
    const panel = h('div');
    const tools2 = h('div', { class: 'row', style: { marginTop: '8px' } },
      h('button', { class: 'btn sm', onclick: async () => {
        try {
          const s = W.sol[qq.id] ||= await api.practiceSolution(qq.id);
          const cv = coverage(ed.innerText, s?.key_points || []);
          extras.replaceChildren(h('div', { class: 'coverage card' }, h('b', {}, `Key-point checklist: ${cv.covered}/${cv.total} detected`),
            h('p', { class: 'small muted' }, 'Automatic keyword check, not AI and not a score — a point can be covered in other words.'),
            h('ul', {}, cv.items.map((i) => h('li', { class: i.hit ? 'hit' : '' }, i.point)))));
        } catch (e) { toast(e.message, 'err'); }
      } }, 'Key-point checklist'),
      h('button', { class: 'btn sm', onclick: async () => {
        try {
          const s = W.sol[qq.id] ||= await api.practiceSolution(qq.id);
          modal({ title: 'Model answer', wide: true, body: h('div', { class: 'answer-box', style: { maxHeight: 'none' } }, s?.model_answer || 'No model answer for this question yet.') });
        } catch (e) { toast(e.message, 'err'); }
      } }, 'Model answer'),
      h('button', { class: 'btn sm primary', onclick: async () => {
        if (words(ed.innerText) < 30) return toast('Write at least 30 words before asking for AI feedback.');
        await flush();
        panel.replaceChildren(evaluationPanel({ question: qq, answer: ed.innerText, attemptId: W.a.id, auto: true }));
      } }, 'Evaluate with AI'));
    return h('div', { class: 'editor-wrap' }, tools, ed, status, tools2, extras, panel);
  }
  ed = h('textarea', { class: 'editor', 'aria-label': 'Your answer', spellcheck: 'false', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'sentences', value: r.text_answer || '' });
  ed.addEventListener('input', () => { touch(qq.id, { text_answer: ed.value, word_count: words(ed.value) }); update(ed.value); renderPaletteSoon(); });
  for (const ev of ['paste', 'drop']) ed.addEventListener(ev, (e) => { e.preventDefault(); toast('Pasting is disabled in strict examination mode.'); });
  update(r.text_answer || '');
  setTimeout(() => ed.focus(), 30);
  return h('div', { class: 'editor-wrap' }, ed, status);
}
let palT; function renderPaletteSoon() { clearTimeout(palT); palT = setTimeout(() => W && renderPalette(), 400); }

function paperModal() {
  modal({ title: 'Question paper', wide: true, body: h('div', { class: 'qlist' }, W.qs.map((qq, i) => h('div', { class: 'qitem' },
    h('div', { class: 'meta' }, h('b', {}, `Q${i + 1}`), h('span', { class: 'tag grey' }, `${+qq.marks} marks`), h('span', { class: 'tag ' + (answered(W.resp[qq.id]) ? 'ok' : 'grey') }, answered(W.resp[qq.id]) ? 'answered' : 'not answered')),
    h('div', { class: 'stem' }, qq.stem.length > 400 ? qq.stem.slice(0, 400) + '…' : qq.stem)))) });
}
function instructionsModal() {
  modal({ title: 'Instructions', body: h('div', {},
    h('p', {}, `Duration ends at ${new Date(Date.parse(W.a.ends_at) - W.offset).toLocaleTimeString('en-IN')}. Answers save automatically.`),
    W.a.config?.negative != null && W.qs.some((x) => x.kind === 'mcq') ? h('p', {}, `Negative marking: ${W.a.config.negative} × marks of the question for each wrong objective answer.`) : null,
    W.a.config?.attemptRequired && W.a.kind !== 'objective' ? h('p', {}, `Descriptive: answer ${W.a.config.attemptRequired}. Only the first ${W.a.config.attemptRequired} answered are evaluated.`) : null,
    h('p', {}, 'Answered & marked for review questions are evaluated.')) });
}

async function submitDialog() {
  leaveQuestion();
  const c = { ans: 0, na: 0, '': 0, mk: 0, amk: 0 };
  W.qs.forEach((qq) => c[status(W.resp[qq.id])]++);
  let warn = null;
  const req = W.a.config?.attemptRequired;
  if (req && W.a.kind !== 'objective') {
    const n = W.qs.filter((qq) => answered(W.resp[qq.id])).length;
    if (n < req) warn = h('p', { class: 'notice' }, `You have answered ${n} of the ${req} required descriptive questions.`);
    if (n > req) warn = h('p', { class: 'notice' }, `You have answered ${n} questions; only the first ${req} answered will be evaluated.`);
  }
  const ok = await modal({ title: 'Submit examination?', body: h('div', {},
    h('table', { class: 't' }, h('tbody', {}, [['Answered', c.ans], ['Answered & marked for review', c.amk], ['Not answered', c.na], ['Marked for review (not answered)', c.mk], ['Not visited', c['']]].map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', { class: 'num' }, String(v)))))),
    warn, h('p', { style: { marginTop: '12px' } }, `Time left: ${clock(remaining())}. You cannot change answers after submitting.`)),
    actions: [{ label: 'Return to exam', value: false }, { label: 'Submit', value: true, primary: true }] });
  if (ok) finish(false);
}

async function finish(auto) {
  if (!W || W.submitting) return;
  W.submitting = true;
  if (auto) toast('Time is up. Submitting your answers…');
  const id = W.a.id, tabs = W.tabSwitches;
  try { leaveQuestion(); } catch { /* ignore */ }
  for (let i = 0; i < 3 && W.dirty.size; i++) { W.saving = false; await flush(); }
  try {
    await api.submitAttempt(id);
    localStorage.removeItem(DRAFT(id));
    if (tabs) localStorage.setItem('rbisim.tabs.' + id, String(tabs));
    teardown();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    showShell();
    go('#/result/' + id);
  } catch (e) {
    W.submitting = false;
    toast('Could not submit: ' + e.message + '. Your answers are kept on this device — check your connection and try again.', 'err');
  }
}
