// Local demo backend: same interface as the Supabase backend, stored in this browser.
import { uid, words } from '../util.js';
import { scoreAttempt } from '../scoring.js';

const K = 'rbisim.local.v1';
const SOL_FIELDS = ['answer', 'explanation', 'model_answer', 'key_points'];
let db = null;
let base = [];

function load() {
  if (db) return db;
  try { db = JSON.parse(localStorage.getItem(K)) || {}; } catch { db = {}; }
  db = {
    profile: { id: 'local', full_name: '', role: 'admin', target_year: null, settings: {} },
    attempts: [], responses: {}, evaluations: [], interviews: [], bookmarks: [], notes: {}, schedule: [],
    custom: [], deleted: [], tests: [], settings: { exam_config: {}, ai_config: {} }, ...db,
  };
  return db;
}
function save() {
  try { localStorage.setItem(K, JSON.stringify(db)); }
  catch { throw new Error('Browser storage is full. Export your data from Settings and clear old attempts.'); }
}

const strip = (q) => { const o = { ...q }; for (const f of SOL_FIELDS) delete o[f]; return o; };
function allFull() {
  load();
  const over = Object.fromEntries(db.custom.map((q) => [q.id, q]));
  const list = base.filter((q) => !db.deleted.includes(q.id)).map((q) => over[q.id] || q);
  for (const q of db.custom) if (!base.some((b) => b.id === q.id)) list.push(q);
  return list;
}
const solutionsFor = (ids) => Object.fromEntries(allFull().filter((q) => ids.includes(q.id)).map((q) => [q.id, Object.fromEntries(SOL_FIELDS.map((f) => [f, q[f] ?? null]))]));

export const local = {
  mode: 'local',
  async init() {
    const res = await fetch('data/questions.json');
    if (!res.ok) throw new Error('Could not load the question bank.');
    base = (await res.json()).map((q) => ({ ...q, status: 'published' }));
    load();
  },
  // ---- auth ----
  async user() { return { id: 'local', email: 'This browser (demo mode)' }; },
  onAuth() {},
  async signIn() {}, async signUp() {}, async signOut() {}, async resetPassword() {}, async updatePassword() { throw new Error('Not available in local demo mode.'); },
  async profile() { return load().profile; },
  async updateProfile(p) { Object.assign(load().profile, p, { role: 'admin' }); save(); return db.profile; },

  // ---- questions ----
  async questions(filter = {}) {
    let list = allFull();
    if (!filter.includeAll) list = list.filter((q) => q.status === 'published');
    return list.map(strip);
  },
  async practiceSolution(qid) {
    const running = load().attempts.find((a) => a.status === 'in_progress' && a.mode === 'strict' && a.question_ids.includes(qid) && Date.parse(a.ends_at) + 120e3 > Date.now());
    if (running) throw new Error('Solutions are hidden during an active strict-mode examination.');
    return solutionsFor([qid])[qid] || null;
  },

  // ---- attempts ----
  async startAttempt({ title, kind, paper, mode, minutes, questionIds, config }) {
    const now = Date.now();
    const a = { id: uid(), user_id: 'local', title, kind, paper, mode, config: config || {}, question_ids: questionIds,
      started_at: new Date(now).toISOString(), ends_at: new Date(now + minutes * 60e3).toISOString(), submitted_at: null,
      status: 'in_progress', score: null, max_score: null, result: null };
    load().attempts.unshift(a);
    db.responses[a.id] = Object.fromEntries(questionIds.map((q) => [q, { question_id: q, answer: null, text_answer: '', marked: false, visited: false, time_spent: 0, word_count: 0 }]));
    save();
    return a;
  },
  async attempts() { return load().attempts; },
  async attempt(id) { return load().attempts.find((a) => a.id === id) || null; },
  async responses(id) { return Object.values(load().responses[id] || {}); },
  async saveResponses(attemptId, list) {
    const a = load().attempts.find((x) => x.id === attemptId);
    if (!a || a.status !== 'in_progress' || Date.now() > Date.parse(a.ends_at) + 120e3) throw new Error('This attempt is closed.');
    for (const r of list) Object.assign(db.responses[attemptId][r.question_id] ||= { question_id: r.question_id }, r, { updated_at: new Date().toISOString() });
    save();
  },
  async submitAttempt(id) {
    const a = load().attempts.find((x) => x.id === id);
    if (!a) throw new Error('Attempt not found');
    if (a.status === 'submitted') return a;
    const qs = allFull().filter((q) => a.question_ids.includes(q.id));
    const out = scoreAttempt(a, qs, db.responses[id] || {}, solutionsFor(a.question_ids));
    Object.assign(a, out, { status: 'submitted', submitted_at: new Date(Math.min(Date.now(), Date.parse(a.ends_at) + 120e3)).toISOString() });
    save();
    return a;
  },
  async review(id) {
    const a = load().attempts.find((x) => x.id === id);
    if (!a || a.status !== 'submitted') throw new Error('Review is available after submission.');
    return solutionsFor(a.question_ids);
  },
  async deleteAttempt(id) { load().attempts = db.attempts.filter((a) => a.id !== id); delete db.responses[id]; save(); },

  // ---- AI (needs the server) ----
  aiAvailable: false,
  async ai() { throw new Error('AI evaluation needs the Supabase backend with a Gemini key (see SETUP.md). The key-point checklist and model answer below work offline.'); },
  async evaluations() { return load().evaluations; },
  async saveInterview(s) { load().interviews.unshift({ id: uid(), created_at: new Date().toISOString(), ...s }); save(); },
  async interviews() { return load().interviews; },

  // ---- personal ----
  async bookmarks() { return load().bookmarks; },
  async toggleBookmark(qid) { const b = load().bookmarks; const i = b.indexOf(qid); if (i >= 0) b.splice(i, 1); else b.push(qid); save(); return i < 0; },
  async notes() { return load().notes; },
  async saveNote(qid, body) { if (body.trim()) load().notes[qid] = { body, updated_at: new Date().toISOString() }; else delete load().notes[qid]; save(); },
  async schedule() { return load().schedule.slice().sort((a, b) => a.day.localeCompare(b.day)); },
  async addSchedule(day, title) { load().schedule.push({ id: uid(), day, title, done: false }); save(); },
  async updateSchedule(id, patch) { Object.assign(load().schedule.find((s) => s.id === id) || {}, patch); save(); },
  async deleteSchedule(id) { load().schedule = db.schedule.filter((s) => s.id !== id); save(); },

  // ---- settings & admin ----
  async appSettings() { return load().settings; },
  async saveAppSettings(patch) { Object.assign(load().settings, patch); save(); },
  async adminQuestions() { return allFull(); },
  async saveQuestion(q) {
    load();
    const full = { ...q, id: q.id || uid(), code: q.code || 'LOCAL-' + Date.now(), updated_at: new Date().toISOString() };
    db.custom = db.custom.filter((c) => c.id !== full.id).concat(full);
    db.deleted = db.deleted.filter((d) => d !== full.id);
    save(); return full;
  },
  async deleteQuestion(id) { load(); db.custom = db.custom.filter((c) => c.id !== id); if (base.some((b) => b.id === id)) db.deleted.push(id); save(); },
  async tests() { return load().tests; },
  async saveTest(t) { load(); const full = { ...t, id: t.id || uid(), created_at: new Date().toISOString() }; db.tests = db.tests.filter((x) => x.id !== full.id).concat(full); save(); return full; },
  async deleteTest(id) { load().tests = db.tests.filter((t) => t.id !== id); save(); },
  async exportAll() { return load(); },
  async resetAll() { localStorage.removeItem(K); db = null; load(); },
  wordCount: words,
};
