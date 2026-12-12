// CU·05 Spotlight — from EFFECT LAB cursor.js › spotlight().
// A light that follows the pointer with lerp smoothing (0.15) and drifts on an
// idle Lissajous path when no pointer is present. Writes --mx / --my (percent)
// on the stage; CSS turns them into a radial light/mask.
// Returns a live `source` ({x, y} normalized) so other effects (CD·11) can share the same light.
import { addTask } from '../core/loop.js';
import { lerp } from '../core/dom.js';
import { env } from '../core/env.js';

export function spotlight(stage, { ease = 0.15, idle = true } = {}) {
  const src = { x: 0.5, y: 0.4, active: false };
  let tx = 0.5, ty = 0.4, releaseT = 0;
  const point = (e) => {
    const r = stage.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; src.active = true;
  };
  stage.addEventListener('pointermove', point, { passive: true });
  stage.addEventListener('pointerdown', point, { passive: true });
  stage.addEventListener('pointerleave', () => (src.active = false));
  // on touch, keep the light where the finger lifted for a moment, then drift again
  stage.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') releaseT = performance.now(); });
  addTask('spotlight', (dt, time, now) => {
    if (releaseT && now - releaseT > 1400) { src.active = false; releaseT = 0; }
    if (!src.active && idle && !env.reduced) { tx = 0.5 + Math.sin(time * 0.8) * 0.3; ty = 0.45 + Math.cos(time * 1.1) * 0.25; }
    src.x = lerp(src.x, tx, ease); src.y = lerp(src.y, ty, ease);
    stage.style.setProperty('--mx', (src.x * 100).toFixed(2) + '%');
    stage.style.setProperty('--my', (src.y * 100).toFixed(2) + '%');
  }, { el: stage, respectReduced: false });
  return src;
}
