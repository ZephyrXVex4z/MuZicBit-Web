// CD·01 3D Tilt (+ CD·07 Depth layers ride on it) — from EFFECT LAB cards.js › tilt().
// The card rotates toward the pointer in real perspective (lerp 0.12), scales up a
// touch while active, and moves a glare highlight (--gx/--gy/--go). Idle sway keeps
// it alive on touch screens. Depth layers inside (`.depth-l`) use translateZ, so the
// parent's rotation gives each layer its own parallax (CD·07).
// Touch: `touch-action: pan-y` keeps vertical scrolling; horizontal drags tilt.
import { addTask } from '../core/loop.js';
import { clamp, lerp } from '../core/dom.js';
import { env } from '../core/env.js';

export function tilt(card, { max = 12, scale = 1.03, sway = true } = {}) {
  let tx = 0, ty = 0, x = 0, y = 0, active = false, hold = false, s = 1, rect = null;
  // Sobre controles interactivos la tarjeta se congela: así el botón no se mueve bajo el dedo/cursor.
  const pt = (e) => {
    if (e.target.closest?.('a, button, input, select, textarea')) { hold = true; return; }
    hold = false;
    rect = rect || card.getBoundingClientRect();
    tx = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    ty = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    active = true;
  };
  const end = () => { active = false; hold = false; rect = null; };
  card.addEventListener('pointerenter', () => (rect = card.getBoundingClientRect()));
  card.addEventListener('pointermove', pt, { passive: true });
  card.addEventListener('pointerdown', (e) => { rect = card.getBoundingClientRect(); pt(e); }, { passive: true });
  card.addEventListener('pointerleave', end);
  card.addEventListener('pointercancel', end);
  card.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') end(); });
  addEventListener('scroll', () => (rect = null), { passive: true });
  const seed = Math.random() * 10;
  const task = addTask('tilt', (dt, time) => {
    if (card.classList.contains('is-source')) return;
    if (!active) {
      const idle = sway && env.coarse && !env.reduced;
      tx = idle ? Math.sin(time * 0.7 + seed) * 0.25 : 0;
      ty = idle ? Math.cos(time * 0.5 + seed) * 0.18 : 0;
    }
    if (hold) return;
    x = lerp(x, tx, 0.12); y = lerp(y, ty, 0.12); s = lerp(s, active ? scale : 1, 0.12);
    card.style.transform = `perspective(1000px) rotateY(${(x * max).toFixed(2)}deg) rotateX(${(-y * max).toFixed(2)}deg) scale(${s.toFixed(3)})`;
    card.style.setProperty('--gx', ((x + 1) * 50).toFixed(1) + '%');
    card.style.setProperty('--gy', ((y + 1) * 50).toFixed(1) + '%');
    card.style.setProperty('--go', active ? '1' : '0.25');
  }, { el: card, respectReduced: false });
  return task;
}
