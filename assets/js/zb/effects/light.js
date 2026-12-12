// CD·11 Dynamic lighting — from EFFECT LAB cards.js › light().
// A light source (pointer, finger, or a shared spotlight `source`) sets --lx / --ly on
// the stage and every `.lit` element inside receives a computed cast shadow (--shadow)
// pointing away from the light plus a gradient angle (--la) facing it.
import { addTask } from '../core/loop.js';
import { $$, clamp, lerp } from '../core/dom.js';
import { env } from '../core/env.js';

export function dynamicLight(stage, { items = '.lit', height = 0.8, soft = 14, source = null, idle = true } = {}) {
  const blocks = $$(items, stage);
  let tx = 0.5, ty = 0.3, x = 0.5, y = 0.3, user = false, down = false;
  let rect = stage.getBoundingClientRect(), centers = [];
  const measure = () => {
    rect = stage.getBoundingClientRect();
    centers = blocks.map((b) => { const r = b.getBoundingClientRect(); return [r.left - rect.left + r.width / 2, r.top - rect.top + r.height / 2]; });
  };
  new ResizeObserver(measure).observe(stage);
  addEventListener('scroll', () => (rect = stage.getBoundingClientRect()), { passive: true });
  if (!source) {
    const pt = (e) => { const r = stage.getBoundingClientRect(); tx = clamp((e.clientX - r.left) / r.width, 0, 1); ty = clamp((e.clientY - r.top) / r.height, 0, 1); user = true; };
    stage.addEventListener('pointerdown', (e) => { down = true; pt(e); });
    stage.addEventListener('pointermove', (e) => { if (down || e.pointerType === 'mouse') pt(e); }, { passive: true });
    stage.addEventListener('pointerup', () => (down = false));
    stage.addEventListener('pointercancel', () => (down = false));
    stage.addEventListener('pointerleave', () => { if (!down) user = false; });
  }
  measure();
  addTask('light', (dt, time) => {
    if (source) { tx = source.x; ty = source.y; }
    else if (!user && idle && !env.reduced) { tx = 0.5 + Math.cos(time * 0.6) * 0.38; ty = 0.45 + Math.sin(time * 0.9) * 0.35; }
    x = lerp(x, tx, 0.12); y = lerp(y, ty, 0.12);
    stage.style.setProperty('--lx', (x * 100).toFixed(2) + '%');
    stage.style.setProperty('--ly', (y * 100).toFixed(2) + '%');
    const lx = x * rect.width, ly = y * rect.height;
    for (let i = 0; i < blocks.length; i++) {
      const c = centers[i]; if (!c) continue;
      const dx = c[0] - lx, dy = c[1] - ly, d = Math.hypot(dx, dy) || 1;
      const len = Math.min(80, d * 0.25) * height;
      const ox = (dx / d) * len, oy = (dy / d) * len;
      blocks[i].style.setProperty('--shadow', `${ox.toFixed(1)}px ${oy.toFixed(1)}px ${(soft + len * 0.4).toFixed(1)}px rgba(0,0,0,${(0.55 - Math.min(0.3, d / 1400)).toFixed(2)})`);
      blocks[i].style.setProperty('--la', `${(Math.atan2(-dy, -dx) * 180 / Math.PI + 90).toFixed(1)}deg`);
      blocks[i].style.setProperty('--lit', clamp(1 - d / Math.max(rect.width, 1), 0, 1).toFixed(3));
    }
  }, { el: stage, respectReduced: false });
}
