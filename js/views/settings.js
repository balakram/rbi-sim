import { api, state } from '../api/index.js';
import { h, toast, download, confirmBox, paperName } from '../util.js';
import { MODES } from '../pattern.js';
import { pattern, loadSession } from '../app.js';

export function settingsView(main) {
  const p = state.profile || {};
  const name = h('input', { type: 'text', value: p.full_name || '', maxlength: 80 });
  const year = h('input', { type: 'number', min: 2025, max: 2035, value: p.target_year || '' });
  const mode = h('select', {}, Object.entries(MODES).map(([k, m]) => h('option', { value: k, selected: (p.settings?.defaultMode || 'strict') === k }, m.label)));
  const P = pattern();
  const pwd = h('input', { type: 'password', minlength: 8, autocomplete: 'new-password' });

  main.replaceChildren(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Settings'))),
    h('div', { class: 'grid g2' },
      h('form', { class: 'card', onsubmit: async (e) => {
        e.preventDefault();
        try { state.profile = await api.updateProfile({ ...p, full_name: name.value.trim(), target_year: +year.value || null, settings: { ...(p.settings || {}), defaultMode: mode.value } }); await loadSession(); toast('Saved', 'ok'); }
        catch (ex) { toast(ex.message, 'err'); }
      } },
        h('h2', {}, 'Profile'), h('label', { class: 'f' }, 'Name shown on the examination screen', name), h('label', { class: 'f' }, 'Target examination year', year),
        h('label', { class: 'f' }, 'Default practice mode', mode), h('button', { class: 'btn primary', type: 'submit' }, 'Save profile')),
      h('div', { class: 'card' }, h('h2', {}, 'Account and data'),
        h('p', { class: 'muted' }, api.mode === 'local' ? 'Local demo mode: all data is stored in this browser only. Clearing browser data deletes it.' : `Signed in as ${state.user?.email}. Your records are private to your account (row-level security).`),
        api.mode === 'supabase' ? h('form', { onsubmit: async (e) => { e.preventDefault(); try { await api.updatePassword(pwd.value); pwd.value = ''; toast('Password changed', 'ok'); } catch (ex) { toast(ex.message, 'err'); } } },
          h('label', { class: 'f' }, 'New password (8+ characters)', pwd), h('button', { class: 'btn', type: 'submit' }, 'Change password')) : null,
        h('div', { class: 'row', style: { marginTop: '12px' } },
          h('button', { class: 'btn', onclick: async () => { try { download(`rbi-sim-data-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await api.exportAll(), null, 1)); } catch (e) { toast(e.message, 'err'); } } }, 'Export my data (JSON)'),
          api.mode === 'local' ? h('button', { class: 'btn danger', onclick: async () => { if (await confirmBox('Delete all local data', 'This removes all attempts, answers, notes and settings stored in this browser.', 'Delete everything', true)) { await api.resetAll(); await loadSession(); toast('Local data cleared'); location.hash = '#/'; } } }, 'Delete all local data') : null))),
    h('div', { class: 'card' }, h('h2', {}, `Examination pattern in use — notification ${P.notification}`),
      h('p', { class: 'muted' }, 'Mocks follow this structure. Administrators can update it when a new notification is released.'),
      h('div', { class: 'scroll' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, h('th', {}, 'Paper'), h('th', {}, 'Part'), h('th', { class: 'num' }, 'Minutes'), h('th', { class: 'num' }, 'Marks'), h('th', {}, 'Structure'))),
        h('tbody', {},
          ['ESI', 'FM'].flatMap((k) => [
            h('tr', {}, h('td', {}, paperName(k)), h('td', {}, 'Objective'), h('td', { class: 'num' }, P.papers[k].objective.minutes), h('td', { class: 'num' }, P.papers[k].objective.marks), h('td', {}, `${P.papers[k].objective.questions} questions (${P.papers[k].objective.oneMark} × 1, ${P.papers[k].objective.twoMark} × 2); −${P.negative} × marks for a wrong answer`)),
            h('tr', {}, h('td', {}, ''), h('td', {}, 'Descriptive'), h('td', { class: 'num' }, P.papers[k].descriptive.minutes), h('td', { class: 'num' }, P.papers[k].descriptive.marks), h('td', {}, `${P.papers[k].descriptive.shown[15]} × 15 and ${P.papers[k].descriptive.shown[10]} × 10 shown; attempt ${P.papers[k].descriptive.attempt[15]} + ${P.papers[k].descriptive.attempt[10]}`))]),
          h('tr', {}, h('td', {}, paperName('ENG')), h('td', {}, 'Descriptive'), h('td', { class: 'num' }, P.papers.ENG.descriptive.minutes), h('td', { class: 'num' }, P.papers.ENG.descriptive.marks), h('td', {}, P.papers.ENG.descriptive.sections.map((s) => `${s.label} ${s.marks}`).join(', '))),
          h('tr', {}, h('td', {}, 'Phase III'), h('td', {}, 'Interview'), h('td', {}, ''), h('td', { class: 'num' }, P.interviewMarks), h('td', {}, 'Final merit = Phase II + interview')))))),
    h('div', { class: 'card' }, h('h2', {}, 'About this simulator'),
      h('p', {}, 'Independent RBI Grade B Practice Simulator – Not affiliated with the Reserve Bank of India. It does not use RBI logos or represent itself as an official site.'),
      h('p', { class: 'muted' }, 'Built-in questions are practice questions written for this simulator. Verified previous-year questions are labelled separately. AI scores are practice estimates using configurable weights; they are not official RBI marks.')),
  );
}
