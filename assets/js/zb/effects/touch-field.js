// TC·08 Multitouch reactive field — from EFFECT LAB touch.js › touchField().
// A canvas dot-grid; every active pointer (Map keyed by pointerId → true multitouch)
// pushes nearby dots away; dots spring back to origin (k) with 0.82 damping. Heat and
// displacement drive colour, alpha and radius. A ghost source drifts when idle.
// Hero variant: pointers are read from the whole hero (content sits above the canvas)
// and the field is touch-scroll friendly (pan-y) unless "play" mode locks the gesture.
import { addTask } from '../core/loop.js';
import { fitCanvas } from '../core/dom.js';
import { env, cssVar } from '../core/env.js';

export function touchField(canvas, { surface = canvas, radius = 120, k = 0.06, badge = null, onCount, ghost = true, ghostAt = () => [0.5, 0.5] } = {}) {
  let settled = false; // MuZicBit: sin contactos y con los puntos en reposo no se redibuja (ahorro en Android)
  let pts = [];
  const build = (w, h) => {
    settled = false; pts = []; const gap = w < 420 ? 22 : env.lite ? 32 : 26;
    for (let y = gap / 2; y < h; y += gap) for (let x = gap / 2; x < w; x += gap) pts.push({ ox: x, oy: y, x, y, vx: 0, vy: 0 });
  };
  const view = fitCanvas(canvas, { dpr: () => Math.min(env.dpr, 1.75), onResize: ({ w, h }) => build(w, h) });
  build(view.w, view.h);
  const touches = new Map();
  const upd = () => { const n = [...touches.values()].filter((t) => t.down).length; if (badge) badge.textContent = `${n} toque${n === 1 ? '' : 's'}`; onCount && onCount(n); };
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  surface.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, { ...pos(e), down: true }); upd(); }, { passive: true });
  surface.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId) || e.pointerType === 'mouse') touches.set(e.pointerId, { ...pos(e), down: touches.get(e.pointerId)?.down || false });
  }, { passive: true });
  const lift = (e) => { touches.delete(e.pointerId); upd(); };
  surface.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') { const t = touches.get(e.pointerId); if (t) t.down = false; } else lift(e); upd(); });
  surface.addEventListener('pointercancel', lift); surface.addEventListener('pointerleave', lift);
  const rgbA = cssVar('--ice'), rgbB = cssVar('--lilac');
  addTask('touchfield', (dt, time) => {
    const { ctx, w, h } = view;
    const srcs = [...touches.values()];
    if (!srcs.length && ghost && !env.reduced) { const [gx, gy] = ghostAt(w, h); srcs.push({ x: w * gx + Math.cos(time * 0.9) * w * 0.16, y: h * gy + Math.sin(time * 1.3) * h * 0.26, down: false, ghost: true }); }
    if (!srcs.length && settled) return;
    let moving = false;
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) {
      let fx = 0, fy = 0, heat = 0;
      for (const s of srcs) {
        const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1, rr = s.down ? radius * 1.3 : radius;
        if (d < rr) { const f = (1 - d / rr) * (s.down ? 9 : 5) * (s.ghost ? 0.6 : 1); fx += dx / d * f; fy += dy / d * f; heat = Math.max(heat, 1 - d / rr); }
      }
      p.vx += fx + (p.ox - p.x) * k; p.vy += fy + (p.oy - p.y) * k; p.vx *= 0.82; p.vy *= 0.82; p.x += p.vx; p.y += p.vy;
      if (Math.abs(p.vx) + Math.abs(p.vy) > 0.02 || Math.abs(p.x - p.ox) + Math.abs(p.y - p.oy) > 0.2) moving = true;
      const disp = Math.min(1, Math.hypot(p.x - p.ox, p.y - p.oy) / 30);
      ctx.fillStyle = disp > 0.05 || heat > 0 ? (heat > 0.5 ? rgbA : rgbB) : 'rgba(255,255,255,.22)';
      ctx.globalAlpha = 0.3 + Math.max(disp, heat) * 0.65;
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.2 + disp * 2.4, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    settled = !srcs.length && !moving;
  }, { el: canvas, respectReduced: false });
  return { clear() { touches.clear(); upd(); } };
}
