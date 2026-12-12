// CU·06 Proximity hover — from EFFECT LAB cursor.js › proximity().
// Every item gets a progressive --p (0…1) from its distance to the pointer, eased with
// lerp(0.2), so things lift and glow as you approach — no hover state required.
// Optimised for a long page: item centres are cached in page coordinates and only
// re-measured on resize/layout, and the task idles once every value has settled.
// Touch: the finger is tracked while it moves over the group; when nothing points
// at the group on touch devices, a slow ghost source keeps the effect discoverable.
import { addTask } from '../core/loop.js';
import { clamp, lerp } from '../core/dom.js';
import { env } from '../core/env.js';

export function proximity(group, items, { radius = 220, strength = 1, ghost = true } = {}) {
  const cells = items.map((el) => ({ el, p: 0, cx: 0, cy: 0 }));
  const measure = () => {
    for (const c of cells) { const r = c.el.getBoundingClientRect(); c.cx = r.left + scrollX + r.width / 2; c.cy = r.top + scrollY + r.height / 2; }
  };
  new ResizeObserver(measure).observe(group);
  addEventListener('load', measure);
  let mx = -9999, my = -9999, active = false, settled = false;
  const move = (e) => { mx = e.clientX + scrollX; my = e.clientY + scrollY; active = true; settled = false; };
  // layout above may shift (fonts, images, tabs) without resizing the group → re-measure on entry
  group.addEventListener('pointerenter', measure, { passive: true });
  addEventListener('resize', measure, { passive: true });
  group.addEventListener('pointermove', move, { passive: true });
  group.addEventListener('pointerdown', move, { passive: true });
  group.addEventListener('pointerleave', () => { active = false; settled = false; });
  group.addEventListener('pointercancel', () => { active = false; settled = false; });
  measure();
  addTask('proximity', (dt, time) => {
    const useGhost = !active && ghost && env.coarse && !env.reduced;
    if (settled && !active && !useGhost) return;
    let px = mx, py = my;
    if (useGhost) {
      const r = group.getBoundingClientRect();
      px = r.left + scrollX + r.width / 2 + Math.cos(time * 0.7) * r.width * 0.38;
      py = r.top + scrollY + r.height / 2 + Math.sin(time * 1.1) * r.height * 0.32;
    } else if (!active) { px = py = -9999; }
    let moving = false;
    for (const c of cells) {
      const d = Math.hypot(c.cx - px, c.cy - py);
      const t = clamp(1 - d / radius, 0, 1) * strength;
      const np = lerp(c.p, t, 0.2);
      if (Math.abs(np - c.p) > 0.002) moving = true;
      c.p = np; c.el.style.setProperty('--p', c.p.toFixed(3));
    }
    settled = !moving;
  }, { el: group, respectReduced: false });
  return { measure };
}
