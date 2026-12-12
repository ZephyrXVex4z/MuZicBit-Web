// MuZicBit — punto de entrada.
// Lenguaje visual de Zephyr Blows (zb.curris.site, Apache-2.0): fondo ambiental,
// hero con partículas-glifo, paneles «demo», cajón de ajustes, toaster y el kit de
// efectos de la UNR. El centro de descargas lee MZB/versions.json (releases.js).
import { initRipple } from './zb/effects/ripple.js';
import { initPress } from './zb/effects/press.js';
import { env, hwLite, emitEnv, cssVar } from './zb/core/env.js';
import { addTask } from './zb/core/loop.js';
import { fitCanvas } from './zb/core/dom.js';
import { loadReleases, fmtSize, fmtDate, abiOf } from './releases.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fx = (p) => import(`./zb/effects/${p}.js`);
const mod = (p) => import(`./zb/modules/${p}.js`);
const whenNear = (el, fn, margin = '300px') => {
  if (!el) return;
  if (!('IntersectionObserver' in window)) return fn();
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: margin });
  io.observe(el);
};
const html = document.documentElement;
html.classList.remove('no-js'); html.classList.add('js');
$$('[data-year]').forEach((e) => (e.textContent = new Date().getFullYear()));

// ======================================================================
// Preferencias (cajón de ajustes) — se guardan en localStorage «mzb:prefs»
// ======================================================================
const ACCENTS = [
  { name: 'Ámbar', c: '#ffb238', sub: 'Ámbar Hi-Res' },
  { name: 'Fósforo', c: '#c6ff4a', sub: 'Fósforo digital' },
  { name: 'Glaciar', c: '#5ee7ff', sub: 'Glaciar' },
  { name: 'Coral', c: '#ff7a59', sub: 'Coral cálido' },
  { name: 'Magenta', c: '#ff5fa2', sub: 'Magenta' },
];
const KEY = 'mzb:prefs';
let prefs = {};
try { prefs = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {} };
// Modo ligero automático en equipos modestos, salvo que el usuario decida otra cosa
if (prefs.lite == null ? hwLite : prefs.lite) html.classList.add('lite'); else html.classList.remove('lite');

const listeners = { accent: new Set() };
function applyAccent(c, persist = true) {
  const a = ACCENTS.find((x) => x.c === c) || ACCENTS[0];
  if (a === ACCENTS[0]) html.style.removeProperty('--accent'); else html.style.setProperty('--accent', a.c);
  if (persist) { prefs.accent = a === ACCENTS[0] ? undefined : a.c; save(); }
  $$('.swatch').forEach((s) => s.setAttribute('aria-checked', String(s.dataset.c === a.c)));
  $$('[data-accent-name]').forEach((e) => (e.textContent = a.sub));
  listeners.accent.forEach((fn) => fn(a.c));
}
$$('[data-swatches]').forEach((g) => {
  g.innerHTML = ACCENTS.map((a) => `<button class="swatch press" type="button" role="radio" aria-checked="false" data-c="${a.c}" style="--c:${a.c}" aria-label="${a.name}"><span>${a.name}</span></button>`).join('');
  g.addEventListener('click', (e) => { const s = e.target.closest('.swatch'); if (s) applyAccent(s.dataset.c); });
  g.addEventListener('keydown', (e) => {
    const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
    e.preventDefault(); const sw = $$('.swatch', g); const i = sw.findIndex((s) => s.getAttribute('aria-checked') === 'true');
    const n = sw[(i + k + sw.length) % sw.length]; applyAccent(n.dataset.c); n.focus();
  });
});
applyAccent(prefs.accent || ACCENTS[0].c, false);
$('[data-accent-reset]')?.addEventListener('click', (e) => { applyAccent(ACCENTS[0].c); flash(e.target); });

// ======================================================================
// Botones (TC·01 ripple + TC·02 press, delegados) y avisos
// ======================================================================
initRipple(document);
initPress(document);

const toaster = $('[data-toaster]');
function toast({ title, msg = '', tone = 'ok', life = 3600 }) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.style.setProperty('--tc', tone === 'ok' ? 'var(--ok)' : tone === 'info' ? 'var(--accent)' : 'var(--warn)');
  t.style.setProperty('--life', life + 'ms');
  t.innerHTML = `<span class="toast__icon" aria-hidden="true"></span><div><p class="toast__title">${esc(title)}</p>${msg ? `<p class="toast__msg">${esc(msg)}</p>` : ''}</div><button class="toast__x" type="button" aria-label="Cerrar aviso"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><span class="toast__bar" aria-hidden="true"></span>`;
  const kill = () => { if (t.classList.contains('is-out')) return; t.classList.add('is-out'); setTimeout(() => t.remove(), 340); };
  t.querySelector('.toast__x').addEventListener('click', kill);
  toaster.append(t); while (toaster.children.length > 3) toaster.firstElementChild.remove();
  setTimeout(kill, life);
}
async function copy(text, title) {
  try { await navigator.clipboard.writeText(text); }
  catch { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); try { document.execCommand('copy'); } catch {} t.remove(); }
  toast({ title, msg: text, tone: 'info' });
}
// Destello del panel al reiniciar (como el botón «Reiniciar» de ZB)
function flash(from) { const d = from?.closest?.('.demo'); if (!d) return; d.classList.remove('is-resetting'); void d.offsetWidth; d.classList.add('is-resetting'); }

// Rango: relleno del carril con --pct
const fillRange = (r) => r.style.setProperty('--pct', `${((r.value - r.min) / (r.max - r.min)) * 100}%`);
$$('input[type=range]').forEach((r) => { fillRange(r); r.addEventListener('input', () => fillRange(r)); });

// ======================================================================
// Capas globales: fondo ambiental, cursor, barra de progreso, cabecera, raíl
// ======================================================================
let amb = null;
mod('ambient').then(({ ambient }) => {
  amb = ambient($('#ambient'), { colors: () => [cssVar('--accent'), cssVar('--accent-3'), cssVar('--accent-2')], lite: () => env.lite });
  amb.enable(prefs.ambient !== false);
  listeners.accent.add(() => amb.refresh());
});
let cursor = null;
const syncCursor = () => {
  const want = prefs.cursor !== false && env.fine && !env.reduced;
  if (want && !cursor) mod('cursor').then(({ customCursor }) => { if (!cursor && prefs.cursor !== false && !env.reduced) cursor = customCursor(); });
  else if (!want && cursor) { cursor.destroy(); cursor = null; }
};
syncCursor();

const topbar = $('[data-topbar]'), prog = $('.scroll-progress span');
let lastY = scrollY, ticking = false;
const scrollJobs = new Set();
function onScroll() {
  ticking = false;
  const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
  prog.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
  topbar.classList.toggle('is-scrolled', y > 12);
  const menuOpen = !$('#mobile-nav').hidden;
  topbar.classList.toggle('is-hidden', !menuOpen && y > 640 && y > lastY + 2);
  if (y < lastY - 2 || y < 640) topbar.classList.remove('is-hidden');
  lastY = y;
  scrollJobs.forEach((fn) => fn());
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', () => requestAnimationFrame(onScroll), { passive: true });
onScroll();
topbar.addEventListener('focusin', () => topbar.classList.remove('is-hidden'));

// Sección activa (navegación superior + raíl)
(() => {
  const links = [...$$('.topnav a'), ...$$('.rail a')];
  const ids = [...new Set(links.map((a) => a.hash.slice(1)))];
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    links.forEach((a) => { const on = a.hash === '#' + e.target.id; a.classList.toggle('is-active', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
  }), { rootMargin: '-45% 0px -50% 0px' });
  ids.forEach((id) => { const s = document.getElementById(id); s && io.observe(s); });
})();

// Aparición de títulos de sección y paneles (escalonada con --d)
const revealIO = 'IntersectionObserver' in window && new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('is-visible'); revealIO.unobserve(e.target); }
}), { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
function reveal(els) { els.forEach((el) => (revealIO && !env.reduced ? revealIO.observe(el) : el.classList.add('is-visible'))); }
reveal($$('.reveal, .demo'));

// ======================================================================
// Menú móvil y cajón de ajustes (con trampa de foco y Escape)
// ======================================================================
const mnav = $('#mobile-nav'), mbtn = $('[data-menu-open]');
const menuIcon = mbtn.innerHTML;
function setMenu(on) {
  mnav.hidden = !on; mbtn.setAttribute('aria-expanded', String(on));
  mbtn.setAttribute('aria-label', on ? 'Cerrar menú' : 'Abrir menú');
  mbtn.innerHTML = on ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' : menuIcon;
  html.classList.toggle('has-modal', on);
  topbar.classList.remove('is-hidden');
  if (on) $('a', mnav).focus({ preventScroll: true });
}
mbtn.addEventListener('click', () => setMenu(mnav.hidden));
mnav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });

const drawer = $('#drawer'), scrim = $('[data-drawer-scrim]'), dOpen = $('[data-drawer-open]');
function setDrawer(on) {
  drawer.classList.toggle('is-open', on); dOpen.setAttribute('aria-expanded', String(on));
  if (on) { scrim.hidden = false; requestAnimationFrame(() => scrim.classList.add('is-open')); setTimeout(() => $('[data-drawer-close]').focus({ preventScroll: true }), 60); }
  else { scrim.classList.remove('is-open'); setTimeout(() => { if (!drawer.classList.contains('is-open')) scrim.hidden = true; }, 330); dOpen.focus({ preventScroll: true }); }
  html.classList.toggle('has-modal', on);
}
dOpen.addEventListener('click', () => setDrawer(true));
$('[data-drawer-close]').addEventListener('click', () => setDrawer(false));
scrim.addEventListener('click', () => setDrawer(false));
const trap = (box, e) => { const f = $$('a[href], button:not([disabled]), input', box).filter((x) => x.offsetParent !== null); if (!f.length) return; const a = f[0], z = f[f.length - 1];
  if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } };
addEventListener('keydown', (e) => {
  if (drawer.classList.contains('is-open')) { if (e.key === 'Escape') setDrawer(false); if (e.key === 'Tab') trap(drawer, e); return; }
  if (!mnav.hidden) { if (e.key === 'Escape') { setMenu(false); mbtn.focus(); } if (e.key === 'Tab') { const f = [mbtn, ...$$('a', mnav)], a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } }
});

// Interruptores del cajón
const PREF_DEFAULT = { ambient: true, grain: true, cursor: true };
function syncPrefInputs() {
  $$('[data-pref]').forEach((i) => {
    const k = i.dataset.pref;
    i.checked = k === 'lite' ? env.lite : k === 'reduce' ? html.classList.contains('reduce-motion') : prefs[k] ?? PREF_DEFAULT[k];
  });
  const fineOnly = $('[data-pref-fine]'); if (fineOnly) fineOnly.hidden = !env.fine;
}
function setPref(k, v) {
  prefs[k] = v; save();
  if (k === 'ambient') { html.classList.toggle('no-ambient', !v); amb?.enable(v); }
  if (k === 'grain') html.classList.toggle('no-grain', !v);
  if (k === 'cursor') syncCursor();
  if (k === 'lite') { html.classList.toggle('lite', v); dispatchEvent(new Event('resize')); amb?.refresh(); }
  if (k === 'reduce') { html.classList.toggle('reduce-motion', v); emitEnv(); syncCursor(); if (v) $$('.reveal, .demo').forEach((d) => d.classList.add('is-visible')); }
}
$$('[data-pref]').forEach((i) => i.addEventListener('change', () => setPref(i.dataset.pref, i.checked)));
$('[data-prefs-reset]').addEventListener('click', () => {
  ['ambient', 'grain', 'cursor'].forEach((k) => setPref(k, true));
  setPref('lite', hwLite); setPref('reduce', false); prefs = {}; save();
  applyAccent(ACCENTS[0].c); syncPrefInputs();
  toast({ title: 'Ajustes restaurados', tone: 'info', life: 2400 });
});
syncPrefInputs();

// ======================================================================
// HERO — título por letras, palabra rotativa y partículas-glifo
// ======================================================================
const hero = $('[data-hero]');
$$('[data-split]', hero).forEach((line, li) => {
  const txt = line.textContent; line.textContent = '';
  [...txt].forEach((ch, i) => { const s = document.createElement('span'); s.className = 'ch'; s.style.setProperty('--i', li * 4 + i); s.textContent = ch; line.append(s); });
});
const heroIn = () => requestAnimationFrame(() => hero.classList.add('is-in'));
(document.fonts?.ready || Promise.resolve()).then(heroIn); setTimeout(heroIn, 900);

(() => {
  const r = $('[data-rotator]'); if (!r) return;
  const words = ['escuchar sin conexión', 'el audio hasta 384 kHz', 'tu biblioteca local', 'letras palabra por palabra', 'adaptarse a tu manera'];
  let i = 0;
  setInterval(() => {
    if (env.reduced || document.hidden) return;
    r.classList.add('is-out');
    setTimeout(() => { i = (i + 1) % words.length; r.textContent = words[i]; r.classList.remove('is-out'); }, 180);
  }, 2800);
})();

mod('hero-glyph').then(({ heroGlyph }) => {
  const g = heroGlyph($('[data-hero-canvas]'), {
    surface: hero, shapes: ['MZB', '|||', 'HI-RES', 'APK'], budget: 2600, lite: () => env.lite,
    colors: () => [cssVar('--accent'), cssVar('--accent-3'), '#eeece6'],
  });
  hero.addEventListener('click', (e) => { const b = e.target.closest('[data-hero-act]'); if (b) g[b.dataset.heroAct](); });
  listeners.accent.add(() => g.refresh());
});

// ======================================================================
// 01 · Escenarios de características
// ======================================================================
// MZ-01 sin conexión: la reproducción sigue aunque se apague la red
(() => {
  const st = $('[data-offline]'), sw = $('[data-offline-toggle]'), lab = $('[data-offline-state]');
  const sync = () => { st.classList.toggle('is-off', !sw.checked); lab.textContent = sw.checked ? 'Con conexión · la música está en tu dispositivo' : 'Sin conexión · la reproducción continúa'; };
  sw.addEventListener('change', sync); sync();
  // Las barras sólo se animan mientras el panel está en pantalla
  new IntersectionObserver((es) => st.classList.toggle('is-on', es[0].isIntersecting && !env.reduced)).observe(st);
})();

// MZ-02 formatos: mosaico con proximidad (CU·06); sin listar formatos concretos
(() => {
  const st = $('[data-formats]'), grid = $('[data-formats-grid]');
  const P = ['M2 12c3-8 5-8 8 0s5 8 8 0 3-4 4-4', 'M2 16V8h5v8h5V8h5v8h5', 'M2 16 8 8v8l6-8v8l6-8', 'M2 12h3l2-6 3 12 3-9 2 5 2-2h5', 'M2 12c2-3 4 3 6 0s4-6 6 0 4 3 8-2', 'M2 14 6 6l4 12 4-12 4 12 4-8', 'M3 18V9M7 18V5M11 18v-7M15 18V7M19 18v-4', 'M2 12c4 0 4-6 8-6s4 12 8 12 2-6 4-6', 'M2 10h4v4h4V8h4v8h4v-6h4'];
  const F = ['FLAC', 'WAV', 'AIFF', 'ALAC', 'MP3', 'AAC', 'OGG', 'OPUS', 'DSD'];
  grid.innerHTML = P.map((d, i) => `<li class="fmt-tile prox"><svg viewBox="0 0 24 24"><path d="${d}"/></svg><span>${F[i]}</span></li>`).join('');
  whenNear(st, () => fx('proximity').then(({ proximity }) => proximity(st, $$('.fmt-tile', grid), { radius: 170, strength: 1 })));
})();

// MZ-03 Hi-Res: muestreo de una señal; más resolución, más fidelidad
(() => {
  const cv = $('[data-wave]'), res = $('[data-wave-res]'), out = $('[data-wave-out]'), ref = $('[data-wave-ref]'), badge = $('[data-wave-badge]');
  let dirty = true, phase = 0, col = cssVar('--accent'), col2 = cssVar('--accent-3');
  const view = fitCanvas(cv, { dpr: () => Math.min(env.dpr, 2), onResize: () => (dirty = true) });
  listeners.accent.add(() => { col = cssVar('--accent'); dirty = true; });
  const sig = (x, p) => Math.sin(x * 2 * Math.PI + p) * 0.55 + Math.sin(x * 6 * Math.PI + p * 1.7) * 0.22 + Math.sin(x * 13 * Math.PI - p) * 0.1;
  const label = (n) => (n < 12 ? 'Resolución baja' : n < 40 ? 'Resolución media' : n < 72 ? 'Resolución alta' : 'Hasta 32-bit · 384 kHz');
  const sync = () => { out.textContent = `×${res.value}`; badge.textContent = label(+res.value); dirty = true; };
  res.addEventListener('input', sync); ref.addEventListener('change', () => (dirty = true)); sync();
  $('[data-wave-reset]').addEventListener('click', (e) => { res.value = 16; ref.checked = true; fillRange(res); sync(); flash(e.currentTarget); });
  addTask('hires-wave', (dt) => {
    const animate = !env.reduced && !env.lite && env.fine;
    if (animate) { phase += dt * 0.6; dirty = true; }
    if (!dirty) return; dirty = false;
    const { ctx, w, h } = view; if (!w) return;
    ctx.clearRect(0, 0, w, h);
    const n = +res.value * 4, mid = h / 2, amp = h * 0.36, x0 = 16, ww = w - 32;
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) { const y = (h / 8) * i; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    if (ref.checked) {
      ctx.strokeStyle = col2; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]); ctx.beginPath();
      for (let i = 0; i <= ww; i += 2) { const y = mid - sig(i / ww, phase) * amp; i ? ctx.lineTo(x0 + i, y) : ctx.moveTo(x0, y); }
      ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    // escalera de muestreo (sample-and-hold)
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.shadowColor = col; ctx.shadowBlur = env.lite ? 0 : 10; ctx.beginPath();
    for (let k = 0; k < n; k++) { const xa = x0 + (k / n) * ww, xb = x0 + ((k + 1) / n) * ww, y = mid - sig(k / n, phase) * amp; k ? ctx.lineTo(xa, y) : ctx.moveTo(xa, y); ctx.lineTo(xb, y); }
    ctx.stroke(); ctx.shadowBlur = 0;
    if (n <= 96) { ctx.fillStyle = col; for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.arc(x0 + (k / n) * ww, mid - sig(k / n, phase) * amp, 2, 0, 7); ctx.fill(); } }
  }, { el: cv, respectReduced: false });
})();

// MZ-05 terminal con efecto de máquina de escribir
(() => {
  const box = $('[data-term]'), out = $('[data-term-out]');
  const L = [['$ ', 'theme set amoled'], ['$ ', 'accent set #FF4081'], ['$ ', 'font set titles "Playfair Display"'], ['$ ', 'lyrics preset "Pixel"'], ['$ ', 'eq preset "Rock"'], ['$ ', 'safevolume status'], ['$ ', 'update check now'], ['', '<i>#</i> Maked by: <b>Zephyr</b>']];
  let timer = 0, run = 0;
  const strip = (s) => s.replace(/<[^>]+>/g, '');
  function play() {
    clearTimeout(timer); const id = ++run;
    if (env.reduced) { out.innerHTML = L.map(([p, t]) => p + t).join('\n') + '\n<span class="caret"></span>'; return; }
    let li = 0, ci = 0, done = [];
    const step = () => {
      if (id !== run) return;
      if (li >= L.length) { out.innerHTML = done.join('\n') + '\n<span class="caret"></span>'; return; }
      const [p, t] = L[li], plain = strip(t);
      ci = Math.min(plain.length, ci + (li === 0 ? 1 : 3));
      out.innerHTML = [...done, p + (ci >= plain.length ? t : esc(plain.slice(0, ci)))].join('\n') + '<span class="caret"></span>';
      if (ci >= plain.length) { done.push(p + t); li++; ci = 0; timer = setTimeout(step, 220); } else timer = setTimeout(step, li === 0 ? 70 : 24);
    };
    step();
  }
  whenNear(box, play, '0px');
  $('[data-term-replay]').addEventListener('click', (e) => { play(); flash(e.currentTarget); });
})();

// 3D-03 lente de refracción (WebGL; se carga al acercarse; alternativa estática)
const lens = $('[data-lens]');
let lensApi = null;
const lensTexture = () => ({
  title: 'MuZicBit', subtitle: 'HI-RES · OFFLINE · ANDROID',
  body: 'Reproductor de música offline Hi-Res para Android. Compatible con diferentes formatos de audio, con interfaz personalizable, desarrollo independiente y actualizaciones periódicas.',
  bg: '#0b0c0f', accent: cssVar('--accent') || '#ffb238', grid: 'rgba(255,255,255,.05)',
  titleFont: '600 132px "Clash Display", system-ui, sans-serif', monoFont: '500 28px "JetBrains Mono", monospace', bodyFont: '400 32px "Satoshi", system-ui, sans-serif',
});
whenNear(lens, () => {
  const go = () => fx('refraction').then(({ refraction }) => {
    const p = Object.fromEntries($$('[data-lens-p]').map((i) => [i.dataset.lensP, +i.value]));
    lensApi = refraction($('canvas', lens), { ...p, idleFps: env.coarse || env.lite ? 24 : 60, texture: lensTexture(), onFail: (m) => { lens.classList.remove('gl-ready'); lens.dataset.fail = m; } });
    if (lensApi) lens.classList.add('gl-ready');
  });
  (document.fonts?.ready || Promise.resolve()).then(go);
});
$$('[data-lens-p]').forEach((i) => i.addEventListener('input', () => {
  const k = i.dataset.lensP; $(`[data-out="${k}"]`).textContent = (+i.value).toFixed(k === 'ca' ? 3 : 2);
  lensApi?.set({ [k]: +i.value });
}));
listeners.accent.add(() => lensApi?.set({ texture: lensTexture() }));

// 01.B · funciones: filtro, ecualizador ilustrativo, letras y modos
(() => {
  const seg = $('[data-mods-filter]'), mods = $$('[data-mods] .mod'), cnt = $('[data-mods-count]');
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    let n = 0; mods.forEach((m) => { const on = b.dataset.g === 'all' || m.dataset.g === b.dataset.g; m.hidden = !on; n += on; });
    cnt.textContent = `${n} ${n === 1 ? 'función' : 'funciones'}`;
  });
  // EQ: curva de 3 bandas (ilustración, no es la respuesta real del DSP)
  const ins = $$('[data-eq-b]'), line = $('[data-eq-line]'), fill = $('[data-eq-fill]'), badge = $('[data-eq-badge]');
  const draw = () => {
    const g = ins.map((i) => +i.value), pts = [];
    for (let x = 0; x <= 300; x += 6) {
      const t = x / 300, w = (c, s) => Math.exp(-((t - c) ** 2) / s);
      pts.push([x, 60 - (g[0] * w(0.12, 0.03) + g[1] * w(0.5, 0.025) + g[2] * w(0.88, 0.03)) * 4]);
    }
    const d = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L');
    line.setAttribute('d', d); fill.setAttribute('d', d + 'L300 120L0 120Z');
    ins.forEach((i, k) => { $(`[data-eq-o="${k}"]`).textContent = `${+i.value > 0 ? '+' : ''}${i.value} dB`; });
    badge.textContent = g.every((v) => v === 0) ? 'Plano' : 'Personalizado';
  };
  ins.forEach((i) => i.addEventListener('input', draw)); draw();
  const lyr = $('[data-lyr]'), now = $('[data-lyr-now]');
  now.innerHTML = 'con toda su calidad Hi-Res,'.split(' ').map((w, i) => `<span style="--i:${i}">${w}</span>`).join(' ');
  whenNear(lyr, () => lyr.classList.add('is-on'), '0px');
  const XP = [['Directo y ligero', 'Simple y básico', 'Escuchar música local sin configurar demasiado.'], ['Control total', 'Avanzado y libre', 'Personalizar interfaz, audio y comportamiento.'], ['Lab & Shell .zx', 'Experimental y en BETA', 'Terminal, scripts, funciones beta y herramientas de desarrollo.']];
  const xs = $('[data-xp-seg]');
  xs.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', xs).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const [k, t, d] = XP[+b.dataset.k];
    $('[data-xp-tag]').textContent = k; $('[data-xp-title]').textContent = t; $('[data-xp-desc]').textContent = d;
  });
})();

// ======================================================================
// 03 · Instalación: TC·06 carrusel con inercia + CD·08 tarjetas giratorias
// ======================================================================
const car = $('[data-carousel]');
whenNear(car, () => Promise.all([fx('carousel'), fx('flip')]).then(([{ carousel }, { flip }]) => {
  const panel = car.closest('.demo');
  const api = carousel($('.car-vp', car), { track: $('.car-track', car), prev: $('[data-car-prev]', panel), next: $('[data-car-next]', panel), dots: $('[data-car-dots]', panel) });
  $$('.dot', panel).forEach((d, i) => d.setAttribute('aria-label', `Ir al paso ${i + 1}`));
  $$('.flip-card', car).forEach((c) => flip(c, { guard: () => !api.dragged() }));
}));

// ======================================================================
// 05 · Acerca: TC·05 mazo deslizable + TC·04 inclinación táctil
// ======================================================================
const deck = $('[data-swipe]');
whenNear(deck, () => fx('swipe').then(({ swipeDeck }) => {
  const st = $('[data-deck-status]');
  const api = swipeDeck(deck, { onChange: (top) => { if (st && top) st.textContent = top.dataset.title; } });
  $('[data-deck-next]').addEventListener('click', () => api.next());
  $('[data-deck-prev]').addEventListener('click', () => api.prev());
}));
const tt = $('[data-touchtilt]');
whenNear(tt, () => fx('touch-tilt').then(({ touchTilt }) => touchTilt(tt, $('.tt-obj', tt), { max: 18, gyroBtn: $('[data-gyro]'), status: $('[data-gyro-status]') })));

// ======================================================================
// 06 · Preguntas: filtro por tema
// ======================================================================
(() => {
  const seg = $('[data-faq-filter]'), items = $$('[data-faq] .qa');
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    items.forEach((q) => { q.hidden = b.dataset.g !== 'all' && q.dataset.g !== b.dataset.g; });
  });
})();

// ======================================================================
// 02 · Centro de descargas
// ======================================================================
const DL = $('[data-dl]'), LATEST = $('[data-dl-latest]'), LIST = $('[data-dl-list]'), HIST = $('[data-history]');
const SRC = $('[data-dl-source]'), UPD = $('[data-updates]');
const ICON = {
  dl: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg>',
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h0M4 12h0M4 18h0"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20zM12 10v4M12 17h0"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4zM4 7l8 6 8-6"/></svg>',
  reset: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/></svg>',
};
let DATA = null;
const byId = (id) => DATA?.versions.find((v) => v.id === id);
const totalSize = (v) => { const s = v.files.map((f) => f.size); return s.length && s.every(Number.isFinite) ? s.reduce((a, b) => a + b, 0) : null; };
const fileWord = (n) => `${n} archivo${n === 1 ? '' : 's'}`;
const chOf = (v) => (v.channel === 'stable' ? 'stable' : v.channel ? 'pre' : 'none');

function badges(v) {
  const b = [];
  if (DATA.stable && v.id === DATA.stable.id) b.push('<span class="badge badge--stable">Última estable</span>');
  else if (DATA.latest && v.id === DATA.latest.id) b.push('<span class="badge badge--new">Más reciente</span>');
  if (v.channel && v.channel !== 'stable') b.push(`<span class="badge badge--pre">${esc(v.channel)}</span>`);
  if (!v.files.length) b.push('<span class="badge badge--warn">Sin archivos</span>');
  return b.join('');
}
function dlLink(f, v, cls = 'btn btn--primary ripple press', text = 'Descargar') {
  return `<a class="${cls}" href="${esc(f.path)}" download="${esc(f.file)}" data-dl-file="${esc(f.file)}" data-dl-ver="${esc(v.id)}" aria-label="Descargar ${esc(f.label || f.file)}${f.size ? ', ' + fmtSize(f.size) : ''}">${ICON.dl}${text}</a>`;
}
// Botón principal de una versión: un solo APK → descarga directa; varios → elegir
function mainAction(v, big = false) {
  const sz = big ? ' btn--lg' : '';
  if (!v.files.length) return '';
  if (v.files.length === 1) return dlLink(v.files[0], v, `btn btn--primary${sz} ripple press`, big ? `Descargar ${esc(v.id)}` : 'Descargar');
  return `<button class="btn btn--primary${sz} ripple press" type="button" data-open="${esc(v.id)}" aria-expanded="false">${ICON.dl}Elegir APK (${v.files.length})</button>`;
}

let voidField = null;
function renderLatest() {
  const v = DATA.stable || DATA.latest;
  if (!v) {
    LATEST.innerHTML = `<article class="demo demo--no-cv dl-void is-visible" aria-labelledby="void-title">
      <div class="demo__stage"><canvas data-void-field aria-hidden="true"></canvas><span class="stage-badge" data-void-badge>0 toques</span>
        <div class="dl-void__copy">
          <span class="demo__tag">DL-00</span>
          <h3 id="void-title">Aún no hay versiones publicadas</h3>
          <p>Cuando se publique el primer APK de MuZicBit aparecerá aquí, listo para descargar y sin registro. Las versiones se organizan automáticamente desde la carpeta <code>/MZB/</code>.</p>
          <button class="btn btn--glass ripple press" type="button" data-recheck>${ICON.reset}Comprobar de nuevo</button>
        </div>
      </div></article>`;
    const cv = $('[data-void-field]', LATEST);
    fx('touch-field').then(({ touchField }) => { voidField = touchField(cv, { surface: cv.parentElement, radius: env.lite ? 90 : 110, badge: $('[data-void-badge]', LATEST), ghost: !env.coarse, ghostAt: (w) => [w > 700 ? 0.72 : 0.5, 0.4] }); });
    return;
  }
  const eq = Array.from({ length: 36 }, (_, i) => `<i style="--h:${18 + Math.round(Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.4)) * 80)};--d:${(i * 0.11).toFixed(2)}"></i>`).join('');
  const ts = fmtSize(totalSize(v));
  const stats = [['Versión', v.version], ['Fecha', fmtDate(v.date)], ['Archivos', fileWord(v.files.length)], ['Tamaño', ts], ['Android mínimo', v.minAndroid ? `${v.minAndroid}+` : null]].filter(([, x]) => x);
  LATEST.innerHTML = `<div class="latest"><article class="demo demo--no-cv is-visible latest__card depth-card" data-tilt data-ver="${esc(v.id)}" aria-labelledby="latest-id">
    <div class="latest__eq depth-l depth-l--1" aria-hidden="true">${eq}</div>
    <div class="depth-l depth-l--3">
      <div class="latest__top"><span class="demo__tag">DL-01</span><div class="badges">${badges(v)}</div></div>
      <h3 class="latest__id" id="latest-id">MZB-<span>${esc(v.version)}</span></h3>
      ${v.title || v.description ? `<p class="latest__desc">${esc(v.title ? v.title + (v.description ? '. ' + v.description : '') : v.description)}</p>` : ''}
    </div>
    <div class="latest__side depth-l depth-l--4">
      <dl class="latest__stats">${stats.map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>
      <div class="latest__actions">
        ${mainAction(v, true)}
        <button class="btn btn--glass ripple press" type="button" data-open="${esc(v.id)}" aria-expanded="false">${ICON.list}Ver archivos y notas</button>
      </div>
    </div>
    <span class="tilt-glare" aria-hidden="true"></span>
  </article></div>`;
  const wrap = $('.latest', LATEST);
  new IntersectionObserver((es) => wrap.classList.toggle('is-live', es[0].isIntersecting && !env.reduced && !env.lite)).observe(wrap);
  if (!env.reduced && env.fine) fx('tilt').then(({ tilt }) => $$('[data-tilt]', LATEST).forEach((c) => tilt(c, { max: 5, scale: 1.005, sway: false })));
}

function renderList() {
  if (!DATA.versions.length) { LIST.innerHTML = ''; LIST.hidden = true; $('.dl-toolbar').hidden = true; return; }
  LIST.hidden = false; $('.dl-toolbar').hidden = false;
  LIST.innerHTML = DATA.versions.map((v, i) => {
    const ts = fmtSize(totalSize(v));
    const files = v.files.map((f) => { const abi = f.variant || abiOf(f.file); return `<li title="${esc(f.file)}">${abi ? `<b>${esc(abi)}</b>` : ''}${esc(f.label || f.file)}</li>`; }).join('');
    return `<article class="demo ver${v.files.length ? '' : ' ver--empty'}" role="listitem" style="--d:${i % 3}" data-ver="${esc(v.id)}" data-ch="${chOf(v)}" data-q="${esc((v.id + ' ' + v.version + ' ' + (v.channel || '') + ' ' + (v.title || '')).toLowerCase())}" aria-labelledby="v-${esc(v.id)}">
      <div class="demo__head"><h3 id="v-${esc(v.id)}">${esc(v.id)}</h3><span class="demo__tag">${String(DATA.versions.length - i).padStart(2, '0')}</span>
        ${v.files.length ? (v.title || v.description ? `<p>${esc(v.title || v.description)}</p>` : '') : '<p>Esta versión no tiene archivos disponibles por ahora.</p>'}</div>
      <div class="ver__stage">
        <div class="badges">${badges(v)}</div>
        <p class="ver__sub"><span>Versión ${esc(v.version)}</span>${v.date ? `<span>${esc(fmtDate(v.date))}</span>` : ''}${v.files.length ? `<span>${fileWord(v.files.length)}</span>` : ''}${ts ? `<span>${ts}</span>` : ''}</p>
        ${files ? `<ul class="ver__files" aria-label="Archivos de ${esc(v.id)}">${files}</ul>` : ''}
      </div>
      <div class="demo__controls">
        <button class="btn btn--ghost btn--sm ripple press" type="button" data-open="${esc(v.id)}" aria-expanded="false">${ICON.list}Ver archivos</button>
        ${mainAction(v).replace('btn btn--primary ripple', 'btn btn--primary btn--sm ripple')}
      </div>
    </article>`;
  }).join('');
  reveal($$('.demo', LIST));
}

function renderHistory() {
  if (!DATA.versions.length) { HIST.innerHTML = '<li class="tl"><div class="tl__head"><h3>Sin versiones todavía</h3></div><p>El historial se completará automáticamente con cada versión publicada en <code>/MZB/</code>.</p></li>'; return; }
  HIST.innerHTML = DATA.versions.map((v) => `<li class="tl">
    <div class="tl__head"><h3>${esc(v.id)}</h3>${v.date ? `<span class="tl__date">${esc(fmtDate(v.date))}</span>` : ''}<div class="badges">${badges(v)}</div></div>
    ${v.title ? `<p><strong>${esc(v.title)}</strong></p>` : ''}
    ${v.description ? `<p>${esc(v.description)}</p>` : ''}
    ${v.changes.length ? `<ul>${v.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
    ${!v.title && !v.description && !v.changes.length ? '<p class="faint">Sin notas publicadas para esta versión.</p>' : ''}
  </li>`).join('');
  histJob();
}
function renderUpdates() {
  const vs = DATA.versions.slice(0, 4);
  UPD.innerHTML = vs.length
    ? vs.map((v, i) => `<li style="--i:${i}"><a href="#${esc(v.id)}" data-open="${esc(v.id)}"><b>${esc(v.id)}</b></a><small>${esc(fmtDate(v.date) || (v.channel === 'stable' ? 'estable' : v.channel || ''))}</small></li>`).join('')
    : '<li class="st-updates__empty"><span class="state__ico" style="width:32px;height:32px;border-radius:10px">' + ICON.reset + '</span><span>La primera versión está en preparación. Aparecerá aquí en cuanto se publique.</span></li>';
}

// Línea de tiempo ligada al scroll
const hStage = $('[data-history-stage]'), hPct = $('[data-history-pct]'), hRail = $('.st-history__rail span');
function histJob() {
  const r = hStage.getBoundingClientRect(), line = innerHeight * 0.62;
  if (r.bottom < -200 || r.top > innerHeight + 200) return;
  const p = clamp((line - r.top) / Math.max(1, r.height), 0, 1);
  hRail.style.setProperty('--hp', p.toFixed(3)); hPct.textContent = `${Math.round(p * 100)}%`;
  $$('.tl', HIST).forEach((li) => li.classList.toggle('is-passed', li.getBoundingClientRect().top < line));
}
scrollJobs.add(histJob);

function panelBody(v) {
  const extra = Object.entries(v.extra || {});
  const rows = [['Versión', v.version], ['Fecha', fmtDate(v.date)], ['Canal', v.channel === 'stable' ? 'Estable' : v.channel], ['Android mínimo', v.minAndroid], ...extra.map(([k, x]) => [k, typeof x === 'object' ? JSON.stringify(x) : x])].filter(([, x]) => x != null && x !== '');
  return `<div class="xp">
    <div class="xp__head">
      <div><p class="lab__index">Archivos de la versión</p><h2 id="xp-title">${esc(v.id)}</h2><div class="badges" style="margin-top:.7rem">${badges(v)}</div></div>
      <button class="icon-btn ripple press" type="button" data-close aria-label="Cerrar">${ICON.close}</button>
    </div>
    ${v.title || v.description || v.changes.length ? `<div class="xp__notes">${v.title ? `<p><strong>${esc(v.title)}</strong></p>` : ''}${v.description ? `<p>${esc(v.description)}</p>` : ''}${v.changes.length ? `<ul>${v.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}</div>` : ''}
    ${rows.length ? `<dl class="xp__extra">${rows.map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>` : ''}
    ${v.files.length ? `<ul class="files" aria-label="APK disponibles">${v.files.map((f) => {
      const abi = f.variant || abiOf(f.file); const s = fmtSize(f.size);
      return `<li class="file">
        <span class="file__ico" aria-hidden="true">APK</span>
        <div>${f.label ? `<p class="file__label">${esc(f.label)}</p>` : ''}<p class="file__name">${esc(f.file)}</p>
          <p class="file__meta">${abi ? `<span>${esc(abi)}</span>` : ''}${s ? `<span>${s}</span>` : '<span>Tamaño no disponible</span>'}${f.sha256 ? `<button class="file__hash" type="button" data-copy="${esc(f.sha256)}" aria-label="Copiar huella SHA-256">SHA-256 ${esc(f.sha256.slice(0, 12))}…</button>` : ''}</p></div>
        ${dlLink(f, v)}
      </li>`; }).join('')}</ul>` : `<div class="state"><span class="state__ico">${ICON.warn}</span><h3>Sin archivos disponibles</h3><p>Esta versión no tiene ningún APK publicado en <code>/MZB/${esc(v.id)}/</code> en este momento.</p></div>`}
    ${v.hidden ? `<p class="ctl-note">${v.hidden === 1 ? 'Un archivo de esta versión no está disponible en el servidor (no existe o está vacío) y se ocultó.' : `${v.hidden} archivos de esta versión no están disponibles en el servidor (no existen o están vacíos) y se ocultaron.`}</p>` : ''}
  </div>`;
}

// CD·09: panel expandible con los archivos (morph FLIP desde la tarjeta)
const panel = $('[data-expand]'), backdrop = $('[data-expand-backdrop]');
let expander = null;
const expP = fx('expand').then(({ expandable }) => (expander = expandable(panel, { backdrop })));
async function openVersion(id, from) {
  const v = byId(id); if (!v) return;
  await expP;
  panel.firstElementChild.innerHTML = panelBody(v);
  const card = from?.closest('[data-ver]') || $(`[data-ver="${CSS.escape(id)}"]`, LIST) || from;
  expander.show(card);
  requestAnimationFrame(() => $('[data-close]', panel)?.focus({ preventScroll: true }));
}

document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); return openVersion(o.dataset.open, o); }
  const c = e.target.closest('[data-copy]'); if (c) return copy(c.dataset.copy, 'Huella SHA-256 copiada');
  const d = e.target.closest('[data-dl-file]');
  if (d) {
    toast({ title: 'Descarga iniciada', msg: d.dataset.dlFile });
    d.classList.add('is-started'); setTimeout(() => d.classList.remove('is-started'), 2000);
  }
  const rc = e.target.closest('[data-recheck]'); if (rc) { flash(rc); toast({ title: 'Comprobando versiones…', tone: 'info', life: 1800 }); boot(true); }
});

// Búsqueda + canal (Todas / Estables / Pruebas)
const filter = $('[data-dl-filter]'), noRes = $('[data-dl-noresults]'), seg = $('[data-dl-channel]');
let channel = 'all';
function applyFilter() {
  const q = filter.value.trim().toLowerCase().replace(/^v/, '');
  let n = 0;
  $$('.ver', LIST).forEach((el) => { const ok = (!q || el.dataset.q.includes(q)) && (channel === 'all' || el.dataset.ch === channel); el.hidden = !ok; if (ok) { n++; el.classList.add('is-visible'); } });
  noRes.hidden = !DATA?.versions.length || n > 0;
}
filter.addEventListener('input', applyFilter);
seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; channel = b.dataset.ch; $$('button', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); applyFilter(); });

// Barra inferior de descarga (móvil): aparece fuera del hero y del centro de descargas
const dock = $('[data-dock]');
let dockIO = null;
function setupDock() {
  const v = DATA.stable || DATA.latest; if (!v) { dock.hidden = true; return; }
  dock.hidden = false;
  $('[data-dock-ver]').textContent = v.id;
  $('[data-dock-meta]').textContent = [DATA.stable && v.id === DATA.stable.id ? 'Última estable' : 'Más reciente', fmtSize(totalSize(v))].filter(Boolean).join(' · ');
  if (dockIO) return;
  const vis = new Set();
  dockIO = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? vis.add(e.target) : vis.delete(e.target))); dock.classList.toggle('is-on', vis.size === 0); }, { threshold: 0 });
  [hero, $('#descargas'), $('.footer')].forEach((el) => dockIO.observe(el));
}

function setStats() {
  const v = DATA.stable || DATA.latest;
  $('[data-stat-ver]').innerHTML = v ? `${esc(v.version)} <small>${DATA.stable && v.id === DATA.stable.id ? 'estable' : 'reciente'}</small>` : 'En preparación';
  $('[data-stat-count]').textContent = String(DATA.versions.length);
  const bv = $('[data-brand-ver]'); if (v) { bv.textContent = v.id; bv.hidden = false; } else bv.hidden = true;
}

let booting = false;
async function boot(again = false) {
  if (booting) return; booting = true;
  DL.setAttribute('aria-busy', 'true');
  try {
    DATA = await loadReleases();
  } catch (err) {
    booting = false;
    DL.setAttribute('aria-busy', 'false');
    LATEST.innerHTML = `<article class="demo demo--no-cv is-visible dl-error"><div class="state"><span class="state__ico">${ICON.warn}</span><h3>No se pudo cargar el índice de versiones</h3><p>Revisa tu conexión e inténtalo de nuevo. Si el problema continúa, el archivo <code>MZB/versions.json</code> no está disponible en el servidor.</p><button class="btn btn--glass ripple press" type="button" data-retry>${ICON.reset}Reintentar</button></div></article>`;
    LIST.innerHTML = ''; HIST.innerHTML = '';
    UPD.innerHTML = '<li class="st-updates__empty"><span>No se pudo consultar el índice de versiones.</span></li>';
    SRC.textContent = 'No se pudo leer MZB/versions.json';
    $('[data-stat-ver]').textContent = 'Sin datos'; $('[data-stat-count]').textContent = '—';
    $('[data-retry]').addEventListener('click', () => { LATEST.innerHTML = '<div class="skel skel--hero" aria-hidden="true"></div>'; boot(); });
    return;
  }
  booting = false;
  DL.setAttribute('aria-busy', 'false');
  SRC.innerHTML = `Fuente: <code>${esc(DATA.source)}</code> · ${DATA.versions.length} ${DATA.versions.length === 1 ? 'versión' : 'versiones'}`;
  renderLatest(); renderList(); renderHistory(); renderUpdates(); setupDock(); setStats(); applyFilter();
  if (again) toast({ title: DATA.versions.length ? 'Índice actualizado' : 'Todavía no hay versiones', msg: `${DATA.versions.length} ${DATA.versions.length === 1 ? 'versión' : 'versiones'} en MZB/versions.json`, tone: 'info', life: 2600 });
  // Enlaces profundos: #MZB-1.2.0 abre directamente esa versión
  if (!again) { const h = decodeURIComponent(location.hash.slice(1)); if (h && byId(h)) { $('#descargas').scrollIntoView(); setTimeout(() => openVersion(h), 450); } }
}
addEventListener('hashchange', () => { const h = decodeURIComponent(location.hash.slice(1)); if (byId(h)) openVersion(h); });
boot();

// ======================================================================
// 07 · Contacto (data/site.json). Sin datos inventados: si no hay canales, se dice.
// ======================================================================
(async () => {
  const box = $('[data-contact]');
  let site = null;
  try { const r = await fetch('data/site.json', { cache: 'no-cache' }); if (r.ok) site = await r.json(); } catch {}
  const list = (site?.contact || []).filter((c) => c && c.label && c.url);
  if (!list.length) {
    box.innerHTML = `<div class="state"><span class="state__ico">${ICON.mail}</span><h3>Aún no hay canales publicados</h3><p>Los medios oficiales de contacto de MuZicBit se publicarán en esta sección. Hasta entonces, desconfía de cualquier perfil o enlace de descarga que no provenga de esta página.</p></div>`;
    return;
  }
  box.innerHTML = `<ul class="contact__list">${list.map((c) => `<li><a class="contact__item press" href="${esc(c.url)}" ${/^https?:/.test(c.url) ? 'target="_blank" rel="noopener"' : ''}><span>${esc(c.type || 'Contacto')}</span><strong>${esc(c.label)}</strong></a></li>`).join('')}</ul>`;
})();
