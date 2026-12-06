// Multi-part mock sessions (e.g. full Phase II = 5 separately timed parts).
import { uid } from './util.js';
import { specForPart } from './builder.js';
import { launch } from './views/exam.js';

const K = 'rbisim.sessions';
const read = () => { try { return JSON.parse(localStorage.getItem(K)) || []; } catch { return []; } };
const write = (v) => { try { localStorage.setItem(K, JSON.stringify(v.slice(0, 50))); } catch { /* ignore */ } };

export const sessions = () => read();
export const getSession = (id) => read().find((s) => s.id === id) || null;
function saveSession(s) { write([s, ...read().filter((x) => x.id !== s.id)]); }

export async function startSession(title, parts, mode, fixedIds) {
  const s = { id: uid(), title, mode, created: new Date().toISOString(), parts: parts.map((p) => ({ ...p, attemptId: null })), fixedIds: fixedIds || null };
  saveSession(s);
  return runPart(s, 0);
}

export async function runPart(s, index) {
  const part = s.parts[index];
  const spec = specForPart(part, s.mode);
  if (s.fixedIds?.[index]) { spec.questionIds = s.fixedIds[index].ids; if (s.fixedIds[index].sections) spec.config.sections = s.fixedIds[index].sections; }
  spec.title = `${s.title} · ${part.label}`;
  spec.kind = s.parts.length > 2 ? 'full' : 'paper';
  spec.config.session = { id: s.id, index, total: s.parts.length, title: s.title };
  const attempt = await launch(spec, { partLabel: `Part ${index + 1} of ${s.parts.length}` });
  if (attempt) { part.attemptId = attempt.id; saveSession(s); }
  return attempt;
}

export async function continueSession(sessionId) {
  const s = getSession(sessionId);
  if (!s) return null;
  const i = s.parts.findIndex((p) => !p.attemptId);
  return i >= 0 ? runPart(s, i) : null;
}
