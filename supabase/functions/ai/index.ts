// Supabase Edge Function "ai" — all AI calls go through here so the Gemini key never reaches the browser.
// Deploy:  supabase functions deploy ai
// Secrets: supabase secrets set GEMINI_API_KEY=...  (optional: GEMINI_MODEL, AI_DAILY_LIMIT)
import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  DEFAULT_WEIGHTS, ENGLISH_WEIGHTS, buildEvaluationPrompt, evaluationSchema, finaliseEvaluation,
  followupPrompt, interviewFeedbackPrompt, finaliseInterview, mcqGenPrompt, wordCount,
} from './logic.ts';

const GEMINI_KEY = Deno.env.get('GEMINI_API_KEY') ?? '';
const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-latest';
const DAILY_LIMIT = Number(Deno.env.get('AI_DAILY_LIMIT') ?? 40);
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? '*';

const cors = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

async function gemini(system: string, user: string, schema: unknown, temperature = 0.2) {
  if (!GEMINI_KEY) throw new HttpError(503, 'AI is not configured on the server (GEMINI_API_KEY missing).');
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature, responseMimeType: 'application/json', responseSchema: schema },
    }),
  });
  if (res.status === 429) throw new HttpError(429, 'The AI service is busy or the free quota is used up. Try again in a minute.');
  if (!res.ok) { console.error('gemini', res.status, await res.text()); throw new HttpError(502, 'The AI service returned an error.'); }
  const data = await res.json();
  const text = (data?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join('');
  try { return JSON.parse(text); } catch { throw new HttpError(502, 'The AI reply could not be read. Please try again.'); }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    if (req.method !== 'POST') throw new HttpError(405, 'POST only');
    const url = Deno.env.get('SUPABASE_URL')!;
    const auth = req.headers.get('Authorization') ?? '';
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) throw new HttpError(401, 'Please sign in.');
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');

    // settings + daily limit
    const { data: settings } = await admin.from('app_settings').select('ai_config').eq('id', 1).single();
    const cfg = settings?.ai_config ?? {};
    if (cfg.enabled === false) throw new HttpError(403, 'AI features are switched off by the administrator.');
    const { data: prof } = await admin.from('profiles').select('role').eq('id', user.id).single();
    const isAdmin = prof?.role === 'admin';
    const limit = Number(cfg.dailyLimit ?? DAILY_LIMIT);
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await admin.from('ai_usage').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
    if (!isAdmin && (count ?? 0) >= limit) throw new HttpError(429, `Daily AI limit reached (${limit} requests in 24 hours).`);
    const logUse = () => admin.from('ai_usage').insert({ user_id: user.id, action });

    // ---------------- descriptive evaluation ----------------
    if (action === 'evaluate') {
      const answer = String(body.answer ?? '').slice(0, 20000);
      if (wordCount(answer) < 5) throw new HttpError(400, 'Write at least a few sentences before asking for evaluation.');
      const qid = String(body.questionId ?? '');
      // no AI help while the question is inside a running strict-mode exam
      const { data: running } = await admin.from('attempts').select('id')
        .eq('user_id', user.id).eq('status', 'in_progress').eq('mode', 'strict').contains('question_ids', [qid])
        .gte('ends_at', new Date(Date.now() - 120e3).toISOString()).limit(1);
      if (running?.length) throw new HttpError(403, 'AI evaluation is disabled during a strict-mode examination. Submit first.');
      const { data: q } = await admin.from('questions').select('id, paper, qtype, marks, word_limit, stem, passage, kind, status').eq('id', qid).single();
      if (!q || q.kind !== 'descriptive' || q.status !== 'published') throw new HttpError(404, 'Question not found.');
      const { data: sol } = await admin.from('question_solutions').select('model_answer, key_points').eq('question_id', qid).maybeSingle();
      const weights = (q.paper === 'ENG' ? cfg.englishWeights : cfg.weights) ?? (q.paper === 'ENG' ? ENGLISH_WEIGHTS : DEFAULT_WEIGHTS);
      const p = buildEvaluationPrompt({ ...q, marks: Number(q.marks), model_answer: sol?.model_answer ?? null, key_points: sol?.key_points ?? [] }, answer, weights);
      const raw = await gemini(p.system, p.user, evaluationSchema());
      const result = finaliseEvaluation(raw, weights, Number(q.marks), answer);
      await logUse();
      let attemptId: string | null = body.attemptId ?? null;
      if (attemptId) {
        const { data: a } = await admin.from('attempts').select('id').eq('id', attemptId).eq('user_id', user.id).maybeSingle();
        if (!a) attemptId = null;
      }
      const { data: saved, error } = await admin.from('evaluations').insert({
        user_id: user.id, attempt_id: attemptId, question_id: qid, answer_text: answer, word_count: wordCount(answer),
        est_marks: result.est_marks, max_marks: result.max_marks, result, model: MODEL,
      }).select('id, created_at').single();
      if (error) console.error(error);
      return json({ ...result, id: saved?.id, created_at: saved?.created_at });
    }

    // ---------------- interview ----------------
    if (action === 'interview_followup') {
      const p = followupPrompt(String(body.question ?? '').slice(0, 1000), String(body.answer ?? '').slice(0, 6000), Array.isArray(body.history) ? body.history.slice(-4) : []);
      const raw = await gemini(p.system, p.user, p.schema, 0.6);
      await logUse();
      return json({ followup: String(raw.followup ?? '').slice(0, 500), why: String(raw.why ?? '').slice(0, 300) });
    }
    if (action === 'interview_feedback') {
      const items = (Array.isArray(body.items) ? body.items : []).slice(0, 20)
        .map((it: any) => ({ q: String(it.q ?? '').slice(0, 1000), a: String(it.a ?? '').slice(0, 6000), metrics: it.metrics }));
      if (!items.length) throw new HttpError(400, 'No answers to review.');
      const p = interviewFeedbackPrompt(items);
      const raw = await gemini(p.system, p.user, p.schema);
      const feedback = finaliseInterview(raw, items.length);
      await logUse();
      const { data: saved } = await admin.from('interview_sessions').insert({
        user_id: user.id, title: String(body.title ?? 'Mock interview').slice(0, 120), transcript: items, feedback,
      }).select('id, created_at').single();
      return json({ ...feedback, id: saved?.id });
    }

    // ---------------- admin: draft AI practice questions ----------------
    if (action === 'generate_mcq') {
      if (!isAdmin) throw new HttpError(403, 'Administrators only.');
      const paper = ['ESI', 'FM'].includes(body.paper) ? body.paper : 'ESI';
      const n = Math.min(10, Math.max(1, Number(body.count) || 5));
      const p = mcqGenPrompt(paper, String(body.topic ?? 'General').slice(0, 120), n);
      const raw = await gemini(p.system, p.user, p.schema, 0.7);
      await logUse();
      const rows = (raw.questions ?? []).filter((x: any) => Array.isArray(x.options) && x.options.length >= 4 && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < x.options.length);
      const created = [];
      for (const x of rows) {
        const { data: qrow } = await admin.from('questions').insert({
          paper, kind: 'mcq', qtype: String(x.qtype || 'single').slice(0, 30), topic: String(body.topic ?? '').slice(0, 120),
          difficulty: ['easy', 'medium', 'hard'].includes(x.difficulty) ? x.difficulty : 'medium', marks: 1,
          stem: String(x.stem).slice(0, 4000), options: x.options.map((o: any) => String(o).slice(0, 600)),
          source: 'ai', verified: false, status: 'review', created_by: user.id,
        }).select('id').single();
        if (qrow) {
          await admin.from('question_solutions').insert({ question_id: qrow.id, answer: x.answer, explanation: String(x.explanation || '').slice(0, 3000) });
          created.push(qrow.id);
        }
      }
      return json({ created: created.length });
    }

    throw new HttpError(400, 'Unknown action.');
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (!(e instanceof HttpError)) console.error(e);
    return json({ error: e instanceof HttpError ? e.message : 'Unexpected server error.' }, status);
  }
});
