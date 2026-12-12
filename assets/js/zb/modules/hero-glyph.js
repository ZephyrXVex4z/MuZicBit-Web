// Campo de partículas-glifo del hero — portado de Zephyr Blows (js/modules/hero.js).
// Cada palabra se rasteriza en un canvas oculto y sus píxeles se convierten en destinos
// de partículas; al cambiar de palabra las mismas partículas se reutilizan (morphing).
// El puntero las repele, un toque las dispersa en ráfaga y cada 7 s cambia la forma.
// MuZicBit: además de palabras, una forma propia «ecualizador» (barras de nivel).
// Presupuesto de partículas reducido en móviles y en modo ligero; en reposo táctil y
// con las partículas asentadas deja de repintar.
import { addTask } from '../core/loop.js';
import { fitCanvas } from '../core/dom.js';
import { env } from '../core/env.js';

const rand = (a, b) => a + Math.random() * (b - a);
const rgb = (hex) => { const h = hex.replace('#', '').trim(); const n = parseInt(h, 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };

export function heroGlyph(canvas, { surface = canvas, shapes = ['MZB'], colors = () => ['#ffb238', '#5ee7ff', '#eceee8'], budget = 2600, lite = () => false, font = '"Clash Display", "Satoshi", sans-serif', onShape } = {}) {
  let particles = [], idx = 0, mode = 'assemble', cols = [], ready = false, settled = false;
  const pointer = { x: -9999, y: -9999, active: false };
  const view = fitCanvas(canvas, { dpr: () => Math.min(env.dpr, lite() ? 1 : 1.5), onResize: () => ready && build() });
  const readColors = () => { cols = colors().map(rgb); settled = false; };
  readColors();

  function draw(o, ow, oh, shape) {
    o.fillStyle = '#fff';
    if (shape === '|||') { // ecualizador
      const n = 9, gap = ow * 0.035, bw = (ow - gap * (n - 1)) / n * 0.78, total = n * bw + (n - 1) * gap, x0 = (ow - total) / 2;
      const hs = [0.35, 0.6, 0.85, 0.55, 1, 0.7, 0.45, 0.8, 0.4];
      hs.forEach((k, i) => { const bh = oh * 0.78 * k; o.beginPath(); o.roundRect ? o.roundRect(x0 + i * (bw + gap), (oh - bh) / 2, bw, bh, bw / 2) : o.rect(x0 + i * (bw + gap), (oh - bh) / 2, bw, bh); o.fill(); });
      return;
    }
    const fs = Math.min(oh * 0.85, (ow / Math.max(shape.length, 1.6)) * 1.25);
    o.textAlign = 'center'; o.textBaseline = 'middle'; o.font = `700 ${fs}px ${font}`; o.fillText(shape, ow / 2, oh / 2);
  }
  function build() {
    const { w, h } = view; if (!w || !h) return;
    const wide = w > 900, shape = shapes[idx % shapes.length];
    const ow = Math.round(wide ? w * 0.34 : w * 0.92), oh = Math.round(wide ? h * 0.62 : h * 0.3);
    const off = document.createElement('canvas'); off.width = ow; off.height = oh;
    const o = off.getContext('2d', { willReadFrequently: true }); draw(o, ow, oh, shape);
    const data = o.getImageData(0, 0, ow, oh).data;
    const b = lite() ? budget * (env.coarse ? 0.35 : 0.45) : env.coarse ? budget * 0.6 : budget;
    const gap = Math.max(3, Math.round(Math.sqrt((ow * oh) / b) * 0.52));
    const pts = [];
    for (let y = 0; y < oh; y += gap) for (let x = 0; x < ow; x += gap) if (data[(y * ow + x) * 4 + 3] > 128) pts.push([x, y]);
    const ox = wide ? w * 0.6 : (w - ow) / 2, oy = wide ? h * 0.16 : h * 0.06;
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const p = particles[i] || { x: pts[i][0] + ox + rand(-80, 80), y: pts[i][1] + oy + rand(-80, 80), vx: 0, vy: 0, s: rand(1.4, 2.8), c: Math.random() < 0.7 ? 0 : Math.random() < 0.5 ? 1 : 2 };
      p.tx = pts[i][0] + ox; p.ty = pts[i][1] + oy; next.push(p);
    }
    particles = next; settled = false; canvas.dataset.count = particles.length; onShape && onShape(shape, idx);
  }
  const api = {
    scatter() { mode = 'scatter'; settled = false; particles.forEach((p) => { p.vx = rand(-14, 14); p.vy = rand(-14, 14); }); },
    assemble() { mode = 'assemble'; settled = false; },
    cycle() { idx = (idx + 1) % shapes.length; build(); mode = 'assemble'; },
    reset() { idx = 0; particles = []; build(); mode = 'assemble'; },
    refresh: readColors,
  };
  surface.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.active = true; settled = false; }, { passive: true });
  surface.addEventListener('pointerleave', () => { pointer.active = false; pointer.x = pointer.y = -9999; });
  surface.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') { pointer.active = false; pointer.x = pointer.y = -9999; } });
  surface.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a,button,input,label')) return;
    const r = canvas.getBoundingClientRect(); const px = e.clientX - r.left, py = e.clientY - r.top; settled = false;
    particles.forEach((p) => { const dx = p.x - px, dy = p.y - py; const d = Math.hypot(dx, dy) || 1; if (d < 220) { const f = (220 - d) / 220 * 18; p.vx += (dx / d) * f; p.vy += (dy / d) * f; } });
  }, { passive: true });
  ready = true; build(); (document.fonts?.ready || Promise.resolve()).then(build);

  let autoT = 0;
  addTask('hero-glyph', (dt, time) => {
    const { ctx, w, h } = view;
    // Modo ligero: la forma no rota sola (sólo al tocar), así el canvas queda en reposo.
    if (!env.reduced && !lite()) { autoT += dt; if (autoT > (env.coarse ? 11 : 7) && mode === 'assemble') { autoT = 0; api.cycle(); } }
    if (settled && !pointer.active && env.coarse) return; // táctil en reposo: cero repintado
    ctx.clearRect(0, 0, w, h);
    const R = 110; let moving = false;
    for (const p of particles) {
      if (mode === 'assemble') { p.vx += (p.tx - p.x) * 0.045; p.vy += (p.ty - p.y) * 0.045; }
      else { p.vy += 0.02; if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1; }
      if (pointer.active) { const dx = p.x - pointer.x, dy = p.y - pointer.y; const d2 = dx * dx + dy * dy; if (d2 < R * R) { const d = Math.sqrt(d2) || 1; const f = ((R - d) / R) * 2.4; p.vx += (dx / d) * f; p.vy += (dy / d) * f; } }
      const damp = mode === 'assemble' ? 0.82 : 0.985; p.vx *= damp; p.vy *= damp; p.x += p.vx; p.y += p.vy;
      if (Math.abs(p.vx) + Math.abs(p.vy) > 0.25 || Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > 0.8) moving = true;
    }
    const tw = !env.coarse && !env.reduced; // centelleo sólo con ratón
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = `rgba(${cols[c]},${c === 2 ? 0.55 : 0.9})`; ctx.beginPath();
      for (const p of particles) if (p.c === c) { const k = tw ? 0.6 + 0.4 * Math.sin(time * 2 + p.tx * 0.05) : 0.85; ctx.rect(p.x, p.y, p.s * k + 0.6, p.s * k + 0.6); }
      ctx.fill();
    }
    settled = mode === 'assemble' && !moving;
  }, { el: canvas, respectReduced: false });
  return api;
}
