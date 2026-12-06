// Supabase backend. All access goes through row-level security; answer keys are
// fetched only through the review functions after an attempt is submitted.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { words } from '../util.js';

let sb = null;
const Q_COLS = 'id, code, phase, paper, kind, qtype, subject, topic, subtopic, difficulty, year, marks, word_limit, stem, passage, options, source, verified, status, created_at';
const ok = ({ data, error }) => { if (error) throw new Error(error.message || 'Database error'); return data; };
const uidNow = async () => (await sb.auth.getUser()).data.user?.id;

async function fnCall(body) {
  const { data, error } = await sb.functions.invoke('ai', { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* keep default */ }
    throw new Error(msg || 'The AI service could not be reached.');
  }
  return data;
}

export const supa = {
  mode: 'supabase',
  async init() {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm');
    sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  },
  // ---- auth ----
  async user() { return (await sb.auth.getSession()).data.session?.user || null; },
  onAuth(cb) { sb.auth.onAuthStateChange((event, session) => cb(event, session?.user || null)); },
  async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
  async signUp(name, email, password) {
    const d = ok(await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: location.origin + location.pathname } }));
    return { needsConfirmation: !d.session };
  },
  async signOut() { await sb.auth.signOut(); },
  async resetPassword(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#/settings' })); },
  async updatePassword(pw) { ok(await sb.auth.updateUser({ password: pw })); },
  async profile() { return ok(await sb.from('profiles').select('*').eq('id', await uidNow()).single()); },
  async updateProfile(p) {
    const patch = { full_name: p.full_name, target_year: p.target_year ?? null, settings: p.settings ?? {} };
    return ok(await sb.from('profiles').update(patch).eq('id', await uidNow()).select().single());
  },

  // ---- questions ----
  async questions() {
    const out = []; let from = 0;
    for (;;) { // page through (PostgREST default limit is 1000)
      const rows = ok(await sb.from('questions').select(Q_COLS).order('code').range(from, from + 999));
      out.push(...rows); if (rows.length < 1000) break; from += 1000;
    }
    return out;
  },
  async practiceSolution(qid) { return ok(await sb.rpc('practice_solution', { p_question: qid }))[0] || null; },

  // ---- attempts ----
  async startAttempt({ title, kind, paper, mode, minutes, questionIds, config }) {
    return ok(await sb.rpc('start_attempt', { p_title: title, p_kind: kind, p_paper: paper, p_mode: mode, p_minutes: Math.round(minutes), p_question_ids: questionIds, p_config: config || {} }));
  },
  async attempts() { return ok(await sb.from('attempts').select('*').eq('user_id', await uidNow()).order('started_at', { ascending: false }).limit(500)); },
  async attempt(id) { return ok(await sb.from('attempts').select('*').eq('id', id).maybeSingle()); },
  async responses(id) { return ok(await sb.from('attempt_responses').select('*').eq('attempt_id', id)); },
  async saveResponses(attemptId, list) {
    for (const r of list) {
      const { question_id, ...patch } = r;
      const rows = ok(await sb.from('attempt_responses').update({ ...patch, updated_at: new Date().toISOString() }).eq('attempt_id', attemptId).eq('question_id', question_id).select('question_id'));
      if (!rows.length) throw new Error('This attempt is closed.');
    }
  },
  async submitAttempt(id) { return ok(await sb.rpc('submit_attempt', { p_attempt: id })); },
  async review(id) {
    const rows = ok(await sb.rpc('attempt_review', { p_attempt: id }));
    return Object.fromEntries(rows.map((r) => [r.question_id, r]));
  },
  async deleteAttempt(id) { ok(await sb.from('attempts').delete().eq('id', id)); },

  // ---- AI ----
  aiAvailable: true,
  async ai(body) { return fnCall(body); },
  async evaluations() { return ok(await sb.from('evaluations').select('*').eq('user_id', await uidNow()).order('created_at', { ascending: false }).limit(300)); },
  async saveInterview(s) { ok(await sb.from('interview_sessions').insert({ title: s.title, transcript: s.transcript, feedback: s.feedback ?? null })); },
  async interviews() { return ok(await sb.from('interview_sessions').select('*').eq('user_id', await uidNow()).order('created_at', { ascending: false }).limit(100)); },

  // ---- personal ----
  async bookmarks() { return ok(await sb.from('bookmarks').select('question_id').eq('user_id', await uidNow())).map((b) => b.question_id); },
  async toggleBookmark(qid) {
    const u = await uidNow();
    const ex = ok(await sb.from('bookmarks').select('question_id').eq('user_id', u).eq('question_id', qid));
    if (ex.length) { ok(await sb.from('bookmarks').delete().eq('user_id', u).eq('question_id', qid)); return false; }
    ok(await sb.from('bookmarks').insert({ question_id: qid })); return true;
  },
  async notes() { return Object.fromEntries(ok(await sb.from('notes').select('*').eq('user_id', await uidNow())).map((n) => [n.question_id, n])); },
  async saveNote(qid, body) {
    const u = await uidNow();
    if (!body.trim()) ok(await sb.from('notes').delete().eq('user_id', u).eq('question_id', qid));
    else ok(await sb.from('notes').upsert({ user_id: u, question_id: qid, body, updated_at: new Date().toISOString() }));
  },
  async schedule() { return ok(await sb.from('schedule').select('*').eq('user_id', await uidNow()).order('day')); },
  async addSchedule(day, title) { ok(await sb.from('schedule').insert({ day, title })); },
  async updateSchedule(id, patch) { ok(await sb.from('schedule').update(patch).eq('id', id)); },
  async deleteSchedule(id) { ok(await sb.from('schedule').delete().eq('id', id)); },

  // ---- settings & admin ----
  async appSettings() { return ok(await sb.from('app_settings').select('*').eq('id', 1).maybeSingle()) || { exam_config: {}, ai_config: {} }; },
  async saveAppSettings(patch) { ok(await sb.from('app_settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1)); },
  async adminQuestions() {
    const qs = await this.questions();
    const sols = []; let from = 0;
    for (;;) { const rows = ok(await sb.from('question_solutions').select('*').range(from, from + 999)); sols.push(...rows); if (rows.length < 1000) break; from += 1000; }
    const m = Object.fromEntries(sols.map((s) => [s.question_id, s]));
    return qs.map((q) => ({ ...q, ...(m[q.id] ? { answer: m[q.id].answer, explanation: m[q.id].explanation, model_answer: m[q.id].model_answer, key_points: m[q.id].key_points } : {}) }));
  },
  async saveQuestion(q) {
    const row = {
      code: q.code || null, phase: q.phase, paper: q.paper, kind: q.kind, qtype: q.qtype, subject: q.subject || '', topic: q.topic || '', subtopic: q.subtopic || '',
      difficulty: q.difficulty, year: q.year || null, marks: q.marks, word_limit: q.word_limit || null, stem: q.stem, passage: q.passage || null,
      options: q.kind === 'mcq' ? q.options : null, source: q.source, verified: !!q.verified, status: q.status, updated_at: new Date().toISOString(),
    };
    const saved = q.id ? ok(await sb.from('questions').update(row).eq('id', q.id).select().single())
      : ok(await sb.from('questions').insert({ ...row, created_by: await uidNow() }).select().single());
    ok(await sb.from('question_solutions').upsert({ question_id: saved.id, answer: q.kind === 'mcq' ? q.answer : null, explanation: q.explanation || null, model_answer: q.model_answer || null, key_points: q.key_points || [] }));
    return saved;
  },
  async deleteQuestion(id) { ok(await sb.from('questions').delete().eq('id', id)); },
  async tests() { return ok(await sb.from('tests').select('*').order('created_at', { ascending: false })); },
  async saveTest(t) { return ok(await sb.from('tests').insert({ title: t.title, kind: t.kind, config: t.config, is_public: true, created_by: await uidNow() }).select().single()); },
  async deleteTest(id) { ok(await sb.from('tests').delete().eq('id', id)); },
  async exportAll() {
    const [profile, attempts, evaluations, interviews, bookmarks, notes, schedule] = await Promise.all([
      this.profile(), this.attempts(), this.evaluations(), this.interviews(), this.bookmarks(), this.notes(), this.schedule()]);
    const responses = {};
    for (const a of attempts.slice(0, 100)) responses[a.id] = await this.responses(a.id);
    return { profile, attempts, responses, evaluations, interviews, bookmarks, notes, schedule };
  },
  wordCount: words,
};
