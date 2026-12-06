// DOM, formatting, dialogs and small SVG charts.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'html') n.innerHTML = v; // only ever used with static, trusted strings
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected') n[k] = !!v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const words = (s) => (String(s || '').trim().match(/\S+/g) || []).length;
export const round = (n, d = 1) => (Number.isFinite(+n) ? Math.round(+n * 10 ** d) / 10 ** d : 0);
export const pct = (a, b, d = 0) => (b ? round((a / b) * 100, d) : 0);
export const clock = (secs) => {
  secs = Math.max(0, Math.floor(secs));
  const hh = Math.floor(secs / 3600), mm = Math.floor((secs % 3600) / 60), ss = secs % 60;
  return (hh ? `${hh}:` : '') + `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
};
export const dur = (secs) => { secs = Math.round(secs || 0); return secs < 60 ? `${secs}s` : `${Math.floor(secs / 60)}m ${secs % 60}s`; };
export const dateStr = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const dayStr = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const paperName = (p) => ({ ESI: 'Paper I – Economic and Social Issues', ENG: 'Paper II – English (Writing Skills)', FM: 'Paper III – Finance and Management', INT: 'Phase III – Interview' })[p] || p;
export const paperShort = (p) => ({ ESI: 'ESI', ENG: 'English', FM: 'F&M', INT: 'Interview' })[p] || p;

// ---------------- toast / modal ----------------
let tT;
export function toast(msg, kind = '') {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast on ' + kind;
  clearTimeout(tT); tT = setTimeout(() => (t.className = 'toast'), 3200);
}

/** modal({title, body: Node|string, actions:[{label, value, primary, danger}]}) → Promise<value|null> */
export function modal({ title, body, actions = [{ label: 'OK', value: true, primary: true }], wide = false }) {
  return new Promise((resolve) => {
    const d = h('dialog', { class: 'modal' + (wide ? ' wide' : '') });
    const close = (v) => { d.close(); d.remove(); resolve(v); };
    d.append(
      h('div', { class: 'modal-head' }, h('h3', {}, title), h('button', { class: 'icon', 'aria-label': 'Close', onclick: () => close(null) }, '×')),
      h('div', { class: 'modal-body' }, typeof body === 'string' ? h('p', {}, body) : body),
      h('div', { class: 'modal-foot' }, actions.map((a) => h('button', { class: 'btn' + (a.primary ? ' primary' : '') + (a.danger ? ' danger' : ''), onclick: () => close(a.value) }, a.label))),
    );
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
    document.body.append(d);
    d.showModal();
  });
}
export const confirmBox = (title, msg, ok = 'Confirm', danger = false) =>
  modal({ title, body: msg, actions: [{ label: 'Cancel', value: false }, { label: ok, value: true, primary: !danger, danger }] });

// ---------------- charts (SVG, sized to container) ----------------
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (t, a) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };

/** lineChart(container, {series:[{name, color, points:[{x,y,label}]}], yMax, ySuffix, empty}) */
export function lineChart(box, opts) {
  const draw = () => {
    box.innerHTML = '';
    const W = box.clientWidth || 600, H = box.clientHeight || 240;
    const all = opts.series.flatMap((s) => s.points);
    if (!all.length) { box.append(h('div', { class: 'chart-empty' }, opts.empty || 'No data yet')); return; }
    const pad = { l: 40, r: 14, t: 14, b: 28 };
    const n = Math.max(...opts.series.map((s) => s.points.length));
    const yMax = opts.yMax ?? Math.max(10, Math.ceil(Math.max(...all.map((p) => p.y)) / 10) * 10);
    const yMin = opts.yMin ?? Math.min(0, ...all.map((p) => p.y));
    const X = (i) => pad.l + (n <= 1 ? (W - pad.l - pad.r) / 2 : (i / (n - 1)) * (W - pad.l - pad.r));
    const Y = (v) => H - pad.b - ((v - yMin) / (yMax - yMin || 1)) * (H - pad.t - pad.b);
    const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': opts.label || 'chart' });
    for (let i = 0; i <= 4; i++) {
      const v = yMin + ((yMax - yMin) * i) / 4;
      svg.append(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: Y(v), y2: Y(v), class: 'grid' }));
      const t = svgEl('text', { x: pad.l - 6, y: Y(v) + 4, 'text-anchor': 'end', class: 'axis' }); t.textContent = Math.round(v) + (opts.ySuffix || ''); svg.append(t);
    }
    const step = Math.max(1, Math.ceil(n / (W < 480 ? 4 : 8)));
    const ref = opts.series[0].points;
    ref.forEach((p, i) => { if (i % step === 0 || i === n - 1) { const t = svgEl('text', { x: X(i), y: H - 8, 'text-anchor': 'middle', class: 'axis' }); t.textContent = p.label ?? i + 1; svg.append(t); } });
    for (const s of opts.series) {
      if (!s.points.length) continue;
      const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
      svg.append(svgEl('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-dasharray': s.dash || '' }));
      s.points.forEach((p, i) => { const c = svgEl('circle', { cx: X(i), cy: Y(p.y), r: 3.5, fill: s.color }); const tt = svgEl('title', {}); tt.textContent = `${s.name}: ${round(p.y)}${opts.ySuffix || ''}${p.label ? ' · ' + p.label : ''}`; c.append(tt); svg.append(c); });
    }
    box.append(svg);
  };
  draw();
  const ro = new ResizeObserver(() => draw()); ro.observe(box);
}

/** HTML bar rows: [{label, value, max, note, color}] */
export function barRows(rows, { suffix = '', empty = 'No data yet' } = {}) {
  if (!rows.length) return h('div', { class: 'chart-empty' }, empty);
  return h('div', { class: 'bars' }, rows.map((r) => h('div', { class: 'bar-row' },
    h('span', { class: 'bar-label', title: r.label }, r.label),
    h('span', { class: 'bar-track' }, h('i', { style: { width: `${Math.max(0, Math.min(100, (r.value / (r.max || 100)) * 100))}%`, background: r.color || '' } })),
    h('span', { class: 'bar-val' }, `${round(r.value)}${suffix}`, r.note ? h('small', {}, ' ' + r.note) : null))));
}

export function download(name, text, type = 'application/json') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a); a.click(); a.remove();
}

// Minimal HTML sanitiser for the formatted answer editor (learning mode)
const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'P', 'BR', 'DIV']);
export function sanitize(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const walk = (node) => {
    for (const c of [...node.childNodes]) {
      if (c.nodeType === 1) {
        if (!ALLOWED.has(c.tagName)) { c.replaceWith(...c.childNodes); walk(node); return; }
        for (const a of [...c.attributes]) c.removeAttribute(a.name);
        walk(c);
      } else if (c.nodeType !== 3) c.remove();
    }
  };
  const root = doc.body.firstChild; walk(root);
  return root.innerHTML;
}

// Let views pass optional (null/false) children and nested arrays to append/replaceChildren.
for (const P of [Element.prototype, DocumentFragment.prototype]) {
  for (const m of ['append', 'prepend', 'replaceChildren']) {
    const orig = P[m];
    P[m] = function (...kids) { return orig.apply(this, kids.flat(Infinity).filter((k) => k != null && k !== false)); };
  }
}
