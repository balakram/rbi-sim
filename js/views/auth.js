import { api } from '../api/index.js';
import { h, toast } from '../util.js';

export function authView(main) {
  let mode = 'in';
  const err = h('p', { class: 'small', style: { color: 'var(--bad)' } });
  const card = h('div', { class: 'card' });
  const render = () => {
    err.textContent = '';
    const name = h('input', { type: 'text', autocomplete: 'name', required: true });
    const email = h('input', { type: 'email', autocomplete: 'email', required: true });
    const pw = h('input', { type: 'password', autocomplete: mode === 'up' ? 'new-password' : 'current-password', minlength: 8, required: mode !== 'reset' });
    const submit = h('button', { class: 'btn primary', type: 'submit', style: { width: '100%', justifyContent: 'center' } },
      mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link');
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault(); err.textContent = ''; submit.disabled = true;
      try {
        if (mode === 'in') await api.signIn(email.value.trim(), pw.value);
        else if (mode === 'up') {
          if (pw.value.length < 8) throw new Error('Use at least 8 characters for the password.');
          const r = await api.signUp(name.value.trim(), email.value.trim(), pw.value);
          if (r.needsConfirmation) { toast('Check your email to confirm your account, then sign in.', 'ok'); mode = 'in'; render(); }
        } else { await api.resetPassword(email.value.trim()); toast('If that email is registered, a reset link is on its way.', 'ok'); mode = 'in'; render(); }
      } catch (ex) { err.textContent = ex.message; } finally { submit.disabled = false; }
    } },
      mode === 'up' ? h('label', { class: 'f' }, 'Full name', name) : null,
      h('label', { class: 'f' }, 'Email', email),
      mode !== 'reset' ? h('label', { class: 'f' }, 'Password', pw) : null,
      err, submit);
    card.replaceChildren(
      h('h1', {}, mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create your account' : 'Reset password'),
      h('p', { class: 'muted' }, 'Your attempts, answers and evaluations are stored in your private account.'),
      form,
      h('div', { class: 'row between small', style: { marginTop: '12px' } },
        mode !== 'up' ? h('a', { href: '#', onclick: (e) => { e.preventDefault(); mode = 'up'; render(); } }, 'Create an account') : h('a', { href: '#', onclick: (e) => { e.preventDefault(); mode = 'in'; render(); } }, 'I already have an account'),
        mode === 'in' ? h('a', { href: '#', onclick: (e) => { e.preventDefault(); mode = 'reset'; render(); } }, 'Forgot password?') : null),
    );
  };
  render();
  main.replaceChildren(h('div', { class: 'auth' }, card));
}
