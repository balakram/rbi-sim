// My answer writing history: every descriptive answer submitted, with evaluations.
import { api, state } from '../api/index.js';
import { h, dateStr, words, round, paperName } from '../util.js';
import { evaluationPanel } from './evaluation.js';

export async function historyView(main) {
  const [attempts, evals] = await Promise.all([api.attempts(), api.evaluations()]);
  const desc = attempts.filter((a) => a.status === 'submitted' && a.question_ids.some((id) => state.qById[id]?.kind === 'descriptive'));
  const items = [];
  for (const a of desc.slice(0, 40)) {
    const rows = await api.responses(a.id);
    for (const r of rows) {
      const q = state.qById[r.question_id];
      if (!q || q.kind !== 'descriptive' || !(r.text_answer || '').trim()) continue;
      items.push({ a, q, r, ev: evals.find((e) => e.attempt_id === a.id && e.question_id === q.id) });
    }
  }
  const paperSel = h('select', {}, h('option', { value: '' }, 'All papers'), ['ESI', 'FM', 'ENG'].map((p) => h('option', { value: p }, paperName(p))));
  const list = h('div', { class: 'qlist' });
  const draw = () => {
    const rows = items.filter((x) => !paperSel.value || x.q.paper === paperSel.value);
    list.replaceChildren(...(rows.length ? rows.map(({ a, q, r, ev }) => h('details', { class: 'qitem' },
      h('summary', { style: { cursor: 'pointer' } }, h('div', { class: 'meta', style: { display: 'inline-flex' } },
        h('span', { class: 'tag' }, q.paper), h('span', { class: 'tag grey' }, `${+q.marks} marks`), h('span', { class: 'tag grey' }, `${words(r.text_answer)} words`),
        ev ? h('span', { class: 'tag ai' }, `AI est. ${round(ev.est_marks, 1)}/${round(ev.max_marks)}`) : h('span', { class: 'tag grey' }, 'not evaluated'),
        h('span', { class: 'small muted' }, dateStr(a.started_at))), h('div', { class: 'stem' }, q.stem.slice(0, 220))),
      h('div', { class: 'answer-box', style: { marginTop: '10px' } }, r.text_answer),
      h('div', { class: 'row', style: { marginTop: '8px' } }, h('a', { class: 'btn sm', href: `#/result/${a.id}` }, 'Open full report')),
      evaluationPanel({ question: q, answer: r.text_answer, attemptId: a.id, existing: ev })))
      : [h('div', { class: 'empty' }, 'No descriptive answers yet. Try Descriptive practice.')]));
  };
  paperSel.addEventListener('change', draw); draw();
  const avg = evals.length ? round(evals.reduce((s, e) => s + (e.est_marks / e.max_marks) * 100, 0) / evals.length, 1) : null;
  main.replaceChildren(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'My answer writing history'),
      h('p', {}, `${items.length} answers written · ${evals.length} AI evaluations${avg != null ? ` · average estimate ${avg}%` : ''}`)), paperSel),
    list);
}
