// Phase III interview preparation: question bank, mock interview (typed or spoken), feedback.
import { api, state } from '../api/index.js';
import { h, toast, shuffle, words, round, dateStr, clock, modal } from '../util.js';

const FILLERS = ['um', 'uh', 'erm', 'like', 'you know', 'basically', 'actually', 'sort of', 'kind of', 'i mean'];
const CRITERIA = ['Content knowledge', 'Clarity', 'Relevance', 'Communication', 'Answer structure'];
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

function metrics(text, seconds, thinkSecs) {
  const w = words(text);
  const low = ' ' + text.toLowerCase().replace(/[^a-z\s]/g, ' ') + ' ';
  const fillers = FILLERS.reduce((n, f) => n + (low.split(` ${f} `).length - 1), 0);
  return { words: w, seconds: Math.round(seconds), wpm: seconds > 5 ? Math.round((w / seconds) * 60) : null, fillers, thinking: Math.round(thinkSecs) };
}

export async function interviewView(main, [tab]) {
  const qs = state.questions.filter((q) => q.kind === 'interview' && q.status === 'published');
  const cats = [...new Set(qs.map((q) => q.topic))];
  const tabs = h('div', { class: 'row', style: { marginBottom: '14px' } },
    [['', 'Question bank'], ['mock', 'Mock interview'], ['sessions', 'My past sessions']].map(([k, l]) => h('a', { class: 'btn' + ((tab || '') === k ? ' primary' : ''), href: '#/interview' + (k ? '/' + k : '') }, l)));
  const head = h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Phase III – Interview preparation'),
    h('p', {}, 'Practise answers aloud or in writing. Feedback covers your answers only — it does not assess personality or predict selection.')));
  const body = h('div');
  main.replaceChildren(head, tabs, body);

  if (tab === 'sessions') return sessionsTab(body);
  if (tab === 'mock') return setupTab(body, qs, cats);

  // ---- question bank ----
  const catSel = h('select', {}, h('option', { value: '' }, 'All categories'), cats.map((c) => h('option', { value: c }, c)));
  const list = h('div', { class: 'qlist' });
  const draw = () => list.replaceChildren(...qs.filter((q) => !catSel.value || q.topic === catSel.value).map((q) => {
    const tip = h('div', { hidden: true, class: 'notice info', style: { marginTop: '8px' } });
    return h('div', { class: 'qitem' }, h('div', { class: 'meta' }, h('span', { class: 'tag' }, q.topic)), h('div', { class: 'stem' }, h('b', {}, q.stem)),
      h('div', { class: 'row', style: { marginTop: '8px' } },
        h('button', { class: 'btn sm', onclick: async () => { if (tip.hidden && !tip.textContent) { try { const s = await api.practiceSolution(q.id); tip.textContent = s?.model_answer || 'No guidance yet.'; } catch (e) { return toast(e.message, 'err'); } } tip.hidden = !tip.hidden; } }, 'What a good answer covers'),
        h('button', { class: 'btn sm primary', onclick: () => runInterview(body, [q], { method: SR ? 'speak' : 'type', followups: api.aiAvailable, readAloud: false }) }, 'Practise this question')), tip);
  }));
  catSel.addEventListener('change', draw); draw();
  body.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, `${qs.length} questions`), catSel), list));
}

function setupTab(body, qs, cats) {
  const checks = cats.map((c) => h('input', { type: 'checkbox', value: c, checked: true }));
  const n = h('select', {}, [5, 8, 10, 12].map((x) => h('option', { value: x }, `${x} questions`)));
  const method = h('select', {}, h('option', { value: 'speak', disabled: !SR }, SR ? 'Speak (microphone, live transcript)' : 'Speak — not supported in this browser'), h('option', { value: 'type', selected: !SR }, 'Type answers'));
  const fu = h('input', { type: 'checkbox', checked: api.aiAvailable, disabled: !api.aiAvailable });
  const aloud = h('input', { type: 'checkbox', checked: 'speechSynthesis' in window, disabled: !('speechSynthesis' in window) });
  body.replaceChildren(h('div', { class: 'card' },
    h('h2', {}, 'Set up a mock interview'),
    h('p', { class: 'muted' }, 'Questions are drawn from the categories you choose, starting with personal background as a real panel usually does.'),
    h('div', { class: 'grid g3' }, cats.map((c, i) => h('label', { class: 'check' }, checks[i], c))),
    h('div', { class: 'grid g3', style: { marginTop: '14px' } }, h('label', { class: 'f' }, 'Length', n), h('label', { class: 'f' }, 'How you will answer', method)),
    h('label', { class: 'check' }, fu, api.aiAvailable ? 'Ask AI follow-up questions based on my answers' : 'AI follow-up questions (needs the Supabase backend)'),
    h('label', { class: 'check' }, aloud, 'Read each question aloud'),
    h('p', { class: 'small muted' }, 'Recordings stay in this browser and are not uploaded. Only the text of your answers is sent for AI feedback.'),
    h('button', { class: 'btn primary', onclick: () => {
      const chosen = checks.filter((c) => c.checked).map((c) => c.value);
      if (!chosen.length) return toast('Choose at least one category.');
      const pool = qs.filter((q) => chosen.includes(q.topic));
      const intro = pool.filter((q) => q.topic === 'Personal background' && /tell us about yourself/i.test(q.stem));
      const rest = shuffle(pool.filter((q) => !intro.includes(q)));
      runInterview(body, [...intro, ...rest].slice(0, +n.value), { method: method.value, followups: fu.checked, readAloud: aloud.checked });
    } }, 'Start mock interview')));
}

function runInterview(body, questions, opts) {
  const items = []; // {q, a, metrics, followup}
  let queue = questions.map((q) => ({ text: q.stem, id: q.id, cat: q.topic }));
  let i = 0, rec = null, recog = null, audioUrl = null;

  const step = () => {
    const cur = queue[i];
    if (!cur) return finish();
    if (opts.readAloud && 'speechSynthesis' in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(cur.text); u.lang = 'en-IN'; u.rate = 0.95; speechSynthesis.speak(u); }
    const shownAt = Date.now(); let startedAt = null;
    const ta = h('textarea', { rows: 8, placeholder: opts.method === 'speak' ? 'Your words appear here as you speak. You can correct them before submitting.' : 'Type your answer as you would say it…' });
    const timer = h('b', {}, '00:00');
    const tick = setInterval(() => { timer.textContent = clock((Date.now() - (startedAt || shownAt)) / 1000); }, 500);
    ta.addEventListener('input', () => { startedAt ||= Date.now(); });
    const recBtn = h('button', { class: 'btn' }, '● Start speaking');
    const recState = h('span', { class: 'small muted' });
    const player = h('div');
    if (opts.method === 'speak') {
      recBtn.addEventListener('click', async () => {
        if (rec) { stopRec(); return; }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const chunks = [];
          rec = new MediaRecorder(stream);
          rec.ondataavailable = (e) => chunks.push(e.data);
          rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); if (audioUrl) URL.revokeObjectURL(audioUrl); audioUrl = URL.createObjectURL(new Blob(chunks, { type: rec?.mimeType || 'audio/webm' })); player.replaceChildren(h('audio', { controls: true, src: audioUrl })); rec = null; };
          rec.start();
          startedAt ||= Date.now();
          if (SR) {
            recog = new SR(); recog.lang = 'en-IN'; recog.continuous = true; recog.interimResults = true;
            const base = ta.value ? ta.value + ' ' : '';
            recog.onresult = (e) => { let txt = ''; for (const r of e.results) txt += r[0].transcript; ta.value = base + txt; };
            recog.onerror = (e) => { recState.textContent = 'Transcription error: ' + e.error + ' — you can type instead.'; };
            recog.start();
          }
          recBtn.textContent = '■ Stop'; recState.replaceChildren(h('span', { class: 'rec-dot' }), 'Recording…');
        } catch { toast('Microphone permission was denied. You can type your answer instead.', 'err'); }
      });
    }
    function stopRec() { try { recog?.stop(); } catch { /* ignore */ } recog = null; try { rec?.stop(); } catch { /* ignore */ } recBtn.textContent = '● Record again'; recState.textContent = 'Recording stopped — review the transcript, then submit.'; }
    const submit = h('button', { class: 'btn primary', onclick: async () => {
      if (rec) stopRec();
      const text = ta.value.trim();
      if (words(text) < 3) return toast('Give an answer first (or use Skip).');
      clearInterval(tick); window.speechSynthesis?.cancel();
      const m = metrics(text, (Date.now() - (startedAt || shownAt)) / 1000, ((startedAt || Date.now()) - shownAt) / 1000);
      items.push({ q: cur.text, a: text, metrics: m, followup: !!cur.followup });
      if (opts.followups && !cur.followup && api.aiAvailable) {
        submit.disabled = true; submit.textContent = 'Panel is thinking…';
        try {
          const f = await api.ai({ action: 'interview_followup', question: cur.text, answer: text, history: items.slice(-4).map((x) => ({ q: x.q, a: x.a })) });
          if (f.followup) queue.splice(i + 1, 0, { text: f.followup, followup: true, why: f.why });
        } catch (e) { toast('Follow-up unavailable: ' + e.message); }
      }
      i++; step();
    } }, 'Submit answer');
    const skip = h('button', { class: 'btn', onclick: () => { if (rec) stopRec(); clearInterval(tick); i++; step(); } }, 'Skip');
    body.replaceChildren(h('div', { class: 'iv-stage' },
      h('div', { class: 'card' },
        h('div', { class: 'row between small muted' }, h('span', {}, `Question ${i + 1} of ${queue.length}${cur.followup ? ' · follow-up' : ''}`), h('span', {}, cur.cat || 'Follow-up')),
        h('div', { class: 'iv-q' }, cur.text), cur.why ? h('p', { class: 'small muted' }, `Why this follow-up: ${cur.why}`) : null,
        opts.method === 'speak' ? h('div', { class: 'row', style: { marginBottom: '8px' } }, recBtn, recState) : null,
        ta, player,
        h('div', { class: 'row', style: { marginTop: '10px' } }, submit, skip, h('span', { class: 'muted small' }, 'Time: ', timer),
          h('button', { class: 'btn sm', style: { marginLeft: 'auto' }, onclick: () => { if (rec) stopRec(); clearInterval(tick); finish(); } }, 'End interview'))),
      h('div', { class: 'card' }, h('h3', {}, 'Tips'), h('ul', { class: 'small' },
        h('li', {}, 'Pause for a moment, then answer in a clear structure: point, explanation, example, conclusion.'),
        h('li', {}, 'Aim for about 1–2 minutes for most answers.'),
        h('li', {}, 'If you do not know, say so honestly and share how you would find out.'),
        h('li', {}, 'Bring in RBI\'s role and current data where relevant.')))));
    ta.focus();
  };

  async function finish() {
    window.speechSynthesis?.cancel();
    if (!items.length) { body.replaceChildren(h('div', { class: 'card empty' }, 'Interview ended with no answers. ', h('a', { href: '#/interview/mock' }, 'Start again'))); return; }
    const title = `Mock interview — ${new Date().toLocaleDateString('en-IN')}`;
    const fbBox = h('div');
    const summary = h('div', { class: 'card' }, h('h2', {}, 'Your answers and measured indicators'),
      h('p', { class: 'small muted' }, 'Speaking rate, filler words and thinking time are measured from your transcript and timings. Typical conversational pace is about 120–160 words per minute.'),
      h('div', { class: 'scroll' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['#', 'Question', 'Words', 'Time', 'Words/min', 'Fillers', 'Thinking time'].map((x, k) => h('th', { class: k > 1 ? 'num' : '' }, x)))),
        h('tbody', {}, items.map((it, k) => h('tr', {}, h('td', {}, k + 1), h('td', {}, it.q), h('td', { class: 'num' }, it.metrics.words), h('td', { class: 'num' }, `${it.metrics.seconds}s`),
          h('td', { class: 'num' }, it.metrics.wpm ?? '—'), h('td', { class: 'num' }, it.metrics.fillers), h('td', { class: 'num' }, `${it.metrics.thinking}s`)))))));
    body.replaceChildren(summary, fbBox);
    if (api.aiAvailable) {
      fbBox.replaceChildren(h('div', { class: 'notice info' }, 'Preparing AI feedback on your answers…'));
      try {
        const fb = await api.ai({ action: 'interview_feedback', title, items: items.map((x) => ({ q: x.q, a: x.a, metrics: x.metrics })) });
        fbBox.replaceChildren(renderFeedback(fb, items));
        return;
      } catch (e) { fbBox.replaceChildren(h('div', { class: 'notice' }, 'AI feedback failed: ' + e.message)); }
    }
    // self-assessment fallback (also saved)
    const sliders = CRITERIA.map((c) => h('select', { 'aria-label': c }, [1, 2, 3, 4, 5].map((v) => h('option', { value: v, selected: v === 3 }, `${v} / 5`))));
    const reflect = h('textarea', { rows: 3, placeholder: 'What would you say differently next time?' });
    fbBox.append(h('div', { class: 'card' }, h('h2', {}, 'Self-assessment'),
      !api.aiAvailable ? h('p', { class: 'notice' }, 'AI feedback needs the Supabase backend with a Gemini key. Rate yourself honestly — or replay your recordings — to track progress.') : null,
      h('div', { class: 'grid g3' }, CRITERIA.map((c, k) => h('label', { class: 'f' }, c, sliders[k]))), h('label', { class: 'f' }, 'Reflection', reflect),
      h('button', { class: 'btn primary', onclick: async () => {
        try {
          await api.saveInterview({ title, transcript: items, feedback: { self: Object.fromEntries(CRITERIA.map((c, k) => [c, +sliders[k].value])), reflection: reflect.value } });
          toast('Session saved', 'ok'); location.hash = '#/interview/sessions';
        } catch (e) { toast(e.message, 'err'); }
      } }, 'Save session')));
  }
  step();
}

function renderFeedback(fb, items) {
  return h('div', { class: 'card' },
    h('div', { class: 'row between' }, h('h2', {}, 'AI feedback'), h('span', { class: 'tag ai' }, 'Practice feedback — not a selection prediction')),
    fb.overall ? h('p', {}, fb.overall) : null,
    fb.strengths?.length ? [h('h3', {}, 'Strengths'), h('ul', {}, fb.strengths.map((x) => h('li', {}, x)))] : null,
    fb.improve?.length ? [h('h3', {}, 'To improve'), h('ul', {}, fb.improve.map((x) => h('li', {}, x)))] : null,
    (fb.answers || []).map((a, k) => h('details', { class: 'qitem', style: { marginTop: '8px' } },
      h('summary', {}, h('b', {}, `Q${k + 1}. ${(items?.[k]?.q || '').slice(0, 120)}`), ' — ', `${round(a.scores.reduce((s, x) => s + x.score, 0) / a.scores.length, 1)}/10`),
      items?.[k] ? h('div', { class: 'answer-box', style: { margin: '8px 0' } }, items[k].a) : null,
      h('div', {}, a.scores.map((s) => h('div', { class: 'crit' }, h('span', {}, s.name), h('b', {}, `${s.score}/10`), h('span', { class: 'muted' }, s.reason)))),
      a.feedback ? h('p', { style: { marginTop: '8px' } }, a.feedback) : null,
      a.better_outline ? h('div', { class: 'notice info' }, h('b', {}, 'Stronger answer outline: '), a.better_outline) : null)),
    h('p', { class: 'small muted', style: { marginTop: '10px' } }, fb.disclaimer || ''),
    h('a', { class: 'btn', href: '#/interview/sessions' }, 'See all sessions'));
}

async function sessionsTab(body) {
  const list = await api.interviews();
  body.replaceChildren(h('div', { class: 'card' }, h('h2', {}, 'My past interview sessions'),
    list.length ? h('div', { class: 'qlist' }, list.map((s) => h('div', { class: 'qitem row between' },
      h('div', {}, h('b', {}, s.title), h('br'), h('span', { class: 'small muted' }, `${dateStr(s.created_at)} · ${(s.transcript || []).length} answers · ${s.feedback?.answers ? 'AI feedback' : s.feedback?.self ? 'self-assessed' : 'no feedback'}`)),
      h('button', { class: 'btn sm', onclick: () => modal({ title: s.title, wide: true, body: s.feedback?.answers ? renderFeedback(s.feedback, s.transcript)
        : h('div', {}, (s.transcript || []).map((t, k) => h('div', { class: 'qitem' }, h('b', {}, `Q${k + 1}. ${t.q}`), h('div', { class: 'answer-box' }, t.a),
          h('p', { class: 'small muted' }, `${t.metrics?.words} words · ${t.metrics?.wpm ?? '—'} wpm · ${t.metrics?.fillers} fillers`))),
          s.feedback?.self ? h('p', {}, 'Self-assessment: ' + Object.entries(s.feedback.self).map(([k, v]) => `${k} ${v}/5`).join(' · ')) : null,
          s.feedback?.reflection ? h('p', {}, 'Reflection: ' + s.feedback.reflection) : null) }) }, 'Open'))))
      : h('div', { class: 'empty' }, 'No sessions yet. ', h('a', { href: '#/interview/mock' }, 'Start a mock interview'))));
}
