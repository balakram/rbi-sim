// AI evaluation request + rendering, with offline key-point coverage fallback.
import { api } from '../api/index.js';
import { h, round, words, toast } from '../util.js';
import { coverage } from '../scoring.js';

export function renderEvaluation(ev) {
  const list = (title, arr) => (arr?.length ? [h('h4', {}, title), h('ul', {}, arr.map((x) => h('li', {}, x)))] : []);
  return h('div', { class: 'eval' },
    h('div', { class: 'row between' },
      h('div', {}, h('b', { style: { fontSize: '1.3rem', color: 'var(--blue)' } }, `${round(ev.est_marks, 1)} / ${round(ev.max_marks, 0)}`), ' ', h('span', { class: 'muted' }, `estimated marks · ${round(ev.score_out_of_10, 1)}/10 overall`)),
      h('span', { class: 'tag ai' }, 'AI practice estimate — not official RBI marking')),
    h('h4', {}, 'Score by criterion'),
    h('div', {}, (ev.criteria || []).map((c) => h('div', { class: 'crit' }, h('span', {}, `${c.name} (${c.weight}%)`), h('b', {}, `${c.score}/10`), h('span', { class: 'muted' }, c.comment)))),
    ev.overall_feedback ? [h('h4', {}, 'Overall feedback'), h('p', {}, ev.overall_feedback)] : null,
    ...list('Strengths', ev.strengths), ...list('Weaknesses', ev.weaknesses), ...list('Missing important points', ev.missing_points),
    ...list('Conceptual mistakes', ev.conceptual_mistakes), ...list('Irrelevant content', ev.irrelevant_content),
    ev.language_corrections?.length ? [h('h4', {}, 'Grammar and language corrections'), h('table', { class: 't' }, h('thead', {}, h('tr', {}, h('th', {}, 'You wrote'), h('th', {}, 'Better'), h('th', {}, 'Why'))),
      h('tbody', {}, ev.language_corrections.map((c) => h('tr', {}, h('td', {}, c.original), h('td', {}, c.corrected), h('td', { class: 'muted' }, c.note || '')))))] : null,
    ...list('Suggestions for improvement', ev.suggestions),
    ev.comparison ? [h('h4', {}, 'Your answer compared with the sample answer'), h('p', {}, ev.comparison)] : null,
    ev.improved_answer ? h('details', {}, h('summary', {}, h('b', {}, 'Improved sample answer')), h('div', { class: 'answer-box', style: { marginTop: '8px' } }, ev.improved_answer)) : null,
  );
}

export function coverageBox(answer, keyPoints) {
  const cv = coverage(answer, keyPoints);
  if (!cv.total) return null;
  return h('div', { class: 'coverage' }, h('b', {}, `Key-point checklist: ${cv.covered}/${cv.total} points detected`),
    h('span', { class: 'small muted' }, ' (automatic keyword check — not a score)'),
    h('ul', { style: { paddingLeft: '4px' } }, cv.items.map((i) => h('li', { class: i.hit ? 'hit' : '' }, i.point))));
}

/** Panel with an "Evaluate" button (or auto-run). Shows existing evaluation if given. */
export function evaluationPanel({ question, answer, attemptId = null, auto = false, existing = null, onDone }) {
  const box = h('div');
  const run = async () => {
    if (!api.aiAvailable) {
      box.replaceChildren(h('div', { class: 'notice' }, 'AI evaluation runs on the server and needs the Supabase backend with a Gemini key (see SETUP.md). In local demo mode, use the key-point checklist and the model answer to review your work.'));
      return;
    }
    if (words(answer) < 5) { toast('Write an answer first.'); return; }
    box.replaceChildren(h('div', { class: 'notice info' }, 'Evaluating your answer… this usually takes 10–30 seconds.'));
    try {
      const ev = await api.ai({ action: 'evaluate', questionId: question.id, answer, attemptId });
      box.replaceChildren(renderEvaluation(ev));
      onDone?.(ev);
    } catch (e) {
      box.replaceChildren(h('div', { class: 'notice' }, 'AI evaluation failed: ' + e.message), btn());
    }
  };
  const btn = () => h('button', { class: 'btn primary sm', onclick: run }, existing ? 'Evaluate again' : 'Evaluate with AI');
  if (existing) box.append(renderEvaluation(existing.result || existing), btn());
  else if (auto) run();
  else box.append(btn());
  return box;
}
