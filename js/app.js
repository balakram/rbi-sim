import { api, state } from './api/index.js';
import { $, $$, h, toast } from './util.js';
import { mergePattern } from './pattern.js';
import { authView } from './views/auth.js';
import { dashboardView } from './views/dashboard.js';
import { objectiveView, descriptiveView, mockView, sectionalView, pyqView } from './views/practice.js';
import { openExam, examActive, activeExamId } from './views/exam.js';
import { resultView } from './views/result.js';
import { interviewView } from './views/interview.js';
import { bankView } from './views/bank.js';
import { historyView } from './views/history.js';
import { analyticsView } from './views/analytics.js';
import { settingsView } from './views/settings.js';
import { adminView } from './views/admin.js';

const routes = {
  '': dashboardView, objective: objectiveView, descriptive: descriptiveView, mock: mockView, sectional: sectionalView, pyq: pyqView,
  interview: interviewView, history: historyView, analytics: analyticsView, bank: bankView, settings: settingsView, admin: adminView,
  result: resultView,
};

export function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
export const pattern = () => mergePattern(state.settings?.exam_config);

async function route() {
  const [path] = location.hash.slice(2).split('?');
  const parts = path.split('/');
  const name = parts[0] || '';
  if (api.mode === 'supabase' && !state.user) { showShell(); return authView($('#main')); }
  if (name === 'exam') { return openExam(parts[1]); }
  if (examActive()) { history.replaceState(null, '', '#/exam/' + activeExamId()); toast('Submit the examination before leaving it.'); return; }
  showShell();
  const view = routes[name] || dashboardView;
  if (name === 'admin' && !state.isAdmin) { location.hash = '#/'; return; }
  $$('#sidebar a').forEach((a) => a.classList.toggle('on', a.dataset.nav === (name || 'dashboard') || (name === 'result' && a.dataset.nav === 'analytics')));
  $('#sidebar').classList.remove('open');
  const main = $('#main');
  main.replaceChildren(h('div', { class: 'empty' }, 'Loading…'));
  window.scrollTo(0, 0);
  try { await view(main, parts.slice(1)); }
  catch (e) { console.error(e); main.replaceChildren(h('div', { class: 'card' }, h('h2', {}, 'Something went wrong'), h('p', {}, e.message || String(e)), h('button', { class: 'btn', onclick: route }, 'Try again'))); }
}

export function showShell() { $('#exam').hidden = true; $('#shell').hidden = false; document.title = 'RBI Grade B Practice Simulator'; }

function renderUser() {
  const box = $('#userBox');
  box.replaceChildren();
  $('#modePill').textContent = api.mode === 'local' ? 'Local demo mode · data stays in this browser' : 'Signed in · synced';
  if (api.mode === 'supabase' && state.user) {
    box.append(h('span', {}, state.profile?.full_name || state.user.email), h('button', { class: 'btn sm', onclick: async () => { await api.signOut(); } }, 'Sign out'));
  } else if (api.mode === 'local') box.append(h('span', {}, state.profile?.full_name || 'Guest candidate'));
  $('#navAdmin').hidden = !state.isAdmin;
}

export async function loadSession() {
  state.user = await api.user();
  if (state.user) {
    state.profile = await api.profile().catch(() => null);
    state.settings = await api.appSettings().catch(() => ({ exam_config: {}, ai_config: {} }));
    await state.refreshQuestions();
  }
  renderUser();
}

async function boot() {
  try {
    await api.init();
    await loadSession();
    api.onAuth(async (event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        const before = state.user?.id;
        await loadSession();
        if (before !== state.user?.id) route();
      }
      if (event === 'PASSWORD_RECOVERY') location.hash = '#/settings';
    });
  } catch (e) {
    $('#boot').textContent = 'Could not start: ' + e.message;
    return;
  }
  $('#boot').remove();
  $('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  window.addEventListener('hashchange', route);
  window.addEventListener('unhandledrejection', (e) => { toast(e.reason?.message || 'Unexpected error', 'err'); });
  route();
}
boot();
