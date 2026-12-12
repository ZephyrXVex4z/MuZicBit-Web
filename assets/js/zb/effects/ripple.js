// TC·01 Ripple — from EFFECT LAB touch.js › ripple().
// A wave is born exactly at the contact point, sized to reach the farthest corner,
// and animated with WAAPI (scale 0→1, fade). Multitouch-safe: every pointerdown
// spawns its own wave. Keyboard (Enter/Space) ripples from the centre.
// Delegated: any element with class `.ripple` gets the effect, including ones added later.
import { env } from '../core/env.js';

function spawn(el, x, y) {
  const r = el.getBoundingClientRect();
  const size = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) * 2;
  const w = document.createElement('span');
  w.className = 'ripple-wave';
  const light = el.classList.contains('btn--primary') || el.dataset.ripple === 'light';
  w.style.cssText = `width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px;--rc:${light ? 'rgba(255,255,255,.5)' : 'rgba(var(--ice-rgb), .28)'}`;
  el.appendChild(w);
  const dur = env.reduced ? 280 : 700;
  w.animate([{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: dur, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => w.remove();
}

export function initRipple(root = document) {
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.ripple');
    if (!el || el.disabled) return;
    const r = el.getBoundingClientRect();
    spawn(el, e.clientX - r.left, e.clientY - r.top);
  }, { passive: true });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target.closest?.('.ripple');
    if (!el || e.repeat) return;
    const r = el.getBoundingClientRect();
    spawn(el, r.width / 2, r.height / 2);
  });
}
