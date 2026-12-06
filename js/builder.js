// Builds test specifications from the question bank according to the exam pattern.
import { state } from './api/index.js';
import { shuffle, paperName } from './util.js';
import { pattern } from './app.js';

const pool = (f) => state.questions.filter((q) => q.status === 'published' && f(q));

export function objectiveSpec(paper, { mode = 'strict', count, topics, minutes, ids, title } = {}) {
  const P = pattern();
  const cfg = P.papers[paper]?.objective;
  let chosen;
  if (ids) chosen = ids;
  else {
    const base = pool((q) => q.paper === paper && q.kind === 'mcq' && (!topics?.length || topics.includes(q.topic)));
    if (!count && cfg && !topics?.length) {
      // full objective section: follow the 1-mark / 2-mark split
      const one = shuffle(base.filter((q) => +q.marks === 1)), two = shuffle(base.filter((q) => +q.marks === 2));
      if (one.length < cfg.oneMark || two.length < cfg.twoMark) throw new Error(`Not enough ${paper} questions in the bank for a full section (need ${cfg.oneMark} one-mark and ${cfg.twoMark} two-mark).`);
      chosen = shuffle([...one.slice(0, cfg.oneMark), ...two.slice(0, cfg.twoMark)]).map((q) => q.id);
    } else {
      const n = Math.min(count || 10, base.length);
      if (!n) throw new Error('No questions match these filters.');
      chosen = shuffle(base).slice(0, n).map((q) => q.id);
    }
  }
  const qs = chosen.map((id) => state.qById[id]).filter(Boolean);
  const mins = minutes ?? (cfg ? Math.max(1, Math.round((cfg.minutes * qs.length) / cfg.questions)) : qs.length);
  return {
    title: title || `${paperName(paper)} — Objective${topics?.length ? ' (' + topics.join(', ') + ')' : ''}`,
    kind: 'objective', paper, mode, minutes: mins, questionIds: qs.map((q) => q.id),
    config: { negative: P.negative, part: 'objective' },
  };
}

export function descriptiveSpec(paper, { mode = 'strict', minutes, ids, title, single } = {}) {
  const P = pattern();
  if (single) {
    const q = state.qById[single];
    const mins = minutes ?? Math.max(5, Math.round(q.marks * (paper === 'ENG' ? 0.9 : 1.6)));
    return { title: title || `Descriptive practice — ${q.topic}`, kind: 'descriptive', paper: q.paper, mode, minutes: mins, questionIds: [q.id],
      config: { part: 'descriptive', attemptRequired: 1, sections: [{ label: q.topic, ids: [q.id], choose: 1 }] } };
  }
  if (paper === 'ENG') {
    const cfg = P.papers.ENG.descriptive;
    const sections = [];
    for (const s of cfg.sections) {
      const qs = shuffle(pool((q) => q.paper === 'ENG' && q.kind === 'descriptive' && q.qtype === s.qtype)).slice(0, s.shown);
      if (qs.length < s.choose) throw new Error(`Not enough ${s.label} questions in the bank.`);
      sections.push({ label: `${s.label} — ${s.marks} marks (attempt ${s.choose === 1 ? 'one' : s.choose})`, ids: qs.map((q) => q.id), choose: s.choose, marks: s.marks });
    }
    return { title: title || `${paperName('ENG')} — Descriptive`, kind: 'descriptive', paper: 'ENG', mode, minutes: minutes ?? cfg.minutes,
      questionIds: sections.flatMap((s) => s.ids), config: { part: 'descriptive', sections, attemptRequired: sections.reduce((n, s) => n + s.choose, 0) } };
  }
  const cfg = P.papers[paper].descriptive;
  const sections = [];
  for (const m of [15, 10]) {
    const qs = ids ? ids.filter((id) => +state.qById[id]?.marks === m) : shuffle(pool((q) => q.paper === paper && q.kind === 'descriptive' && +q.marks === m)).slice(0, cfg.shown[m]).map((q) => q.id);
    if (qs.length < cfg.attempt[m]) throw new Error(`Not enough ${m}-mark ${paper} descriptive questions in the bank.`);
    sections.push({ label: `${m}-mark questions (attempt any ${cfg.attempt[m]})`, ids: qs, choose: cfg.attempt[m], marks: m });
  }
  return { title: title || `${paperName(paper)} — Descriptive`, kind: 'descriptive', paper, mode, minutes: minutes ?? cfg.minutes,
    questionIds: sections.flatMap((s) => s.ids), config: { part: 'descriptive', sections, attemptRequired: sections.reduce((n, s) => n + s.choose, 0) } };
}

/** Parts of a full Phase II mock, in exam order. Each part becomes its own timed attempt. */
export function fullMockParts() {
  return [
    { label: 'Paper I (ESI) — Objective', paper: 'ESI', part: 'objective' },
    { label: 'Paper I (ESI) — Descriptive', paper: 'ESI', part: 'descriptive' },
    { label: 'Paper II — English (Writing Skills)', paper: 'ENG', part: 'descriptive' },
    { label: 'Paper III (F&M) — Objective', paper: 'FM', part: 'objective' },
    { label: 'Paper III (F&M) — Descriptive', paper: 'FM', part: 'descriptive' },
  ];
}
export function paperParts(paper) { return fullMockParts().filter((p) => p.paper === paper); }

export function specForPart(part, mode) {
  return part.part === 'objective' ? objectiveSpec(part.paper, { mode }) : descriptiveSpec(part.paper, { mode });
}
