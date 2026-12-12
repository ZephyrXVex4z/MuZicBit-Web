// TC·06 Touch carousel — from EFFECT LAB touch.js › carousel().
// Pointer drag (mouse + touch) with measured velocity, rubber-band (0.35) past the
// edges, friction inertia (v *= friction) and snap-to-nearest using a projected
// landing point x + v·(1/(1-f))·0.6. Arrow keys, prev/next buttons and dots
// (aria-current) included. `touch-action: pan-y` keeps vertical page scroll.
import { addTask } from '../core/loop.js';
import { $$, clamp, lerp } from '../core/dom.js';

export function carousel(vp, { track, prev, next, dots, friction = 0.92, onChange } = {}) {
  const slides = $$('.car-slide', track);
  dots.innerHTML = slides.map((s, i) => `<button type="button" class="dot press" aria-label="Ir al proyecto ${i + 1}"></button>`).join('');
  const dotBtns = $$('button', dots);
  let x = 0, v = 0, target = null, dragging = false, lastX = 0, lastT = 0, cur = -1, moved = 0, startY = 0, startX = 0, axis = null;
  const offsets = () => slides.map((s) => -(s.offsetLeft - (vp.clientWidth - s.offsetWidth) / 2));
  const bounds = () => { const o = offsets(); return [o[o.length - 1], o[0]]; };
  const nearest = (pos = x) => { const o = offsets(); let bi = 0; o.forEach((p, i) => { if (Math.abs(p - pos) < Math.abs(o[bi] - pos)) bi = i; }); return bi; };
  const goTo = (i) => { i = clamp(i, 0, slides.length - 1); target = offsets()[i]; v = 0; };
  vp.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    dragging = true; target = null; lastX = startX = e.clientX; startY = e.clientY; lastT = performance.now(); v = 0; moved = 0; axis = e.pointerType === 'mouse' ? 'x' : null;
  });
  vp.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    if (!axis) { // decide intent on touch: horizontal → carousel, vertical → let the page scroll
      const ax = Math.abs(e.clientX - startX), ay = Math.abs(e.clientY - startY);
      if (ax < 4 && ay < 4) return;
      axis = ax > ay ? 'x' : 'y';
      if (axis === 'y') { dragging = false; return; }
    }
    if (!vp.hasPointerCapture(e.pointerId)) try { vp.setPointerCapture(e.pointerId); } catch {}
    const now = performance.now(); const dx = e.clientX - lastX; moved += Math.abs(dx);
    const [lo, hi] = bounds(); const over = x > hi || x < lo; x += over ? dx * 0.35 : dx;
    v = dx / Math.max(1, now - lastT) * 16; lastX = e.clientX; lastT = now;
    vp.classList.toggle('is-dragging', moved > 6);
  });
  const end = () => {
    if (!dragging) return; dragging = false; vp.classList.remove('is-dragging');
    const proj = x + v * (1 / (1 - friction)) * 0.6;
    goTo(nearest(proj));
  };
  vp.addEventListener('pointerup', end); vp.addEventListener('pointercancel', end);
  vp.addEventListener('lostpointercapture', end);
  vp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(nearest() + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(nearest() - 1); }
  });
  prev?.addEventListener('click', () => goTo(nearest() - 1));
  next?.addEventListener('click', () => goTo(nearest() + 1));
  dotBtns.forEach((b, i) => b.addEventListener('click', () => goTo(i)));
  addTask('carousel', () => {
    const [lo, hi] = bounds();
    if (!dragging) {
      if (target != null) { x = lerp(x, target, 0.14); if (Math.abs(target - x) < 0.3) { x = target; target = null; } }
      else { x += v; v *= friction; if (x > hi) { x = lerp(x, hi, 0.15); v *= 0.5; } if (x < lo) { x = lerp(x, lo, 0.15); v *= 0.5; } }
    }
    track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    const n = nearest();
    if (n !== cur) {
      cur = n;
      slides.forEach((s, i) => { s.classList.toggle('is-current', i === n); s.inert = false; });
      dotBtns.forEach((b, i) => b.setAttribute('aria-current', String(i === n)));
      if (prev) prev.disabled = n === 0; if (next) next.disabled = n === slides.length - 1;
      onChange && onChange(n);
    }
  }, { el: vp, respectReduced: false });
  requestAnimationFrame(() => { x = offsets()[0]; });
  new ResizeObserver(() => { const o = offsets(); x = o[Math.max(0, cur)] ?? x; target = null; }).observe(vp);
  // focusing a slide via keyboard brings it to centre
  slides.forEach((s, i) => s.addEventListener('focusin', () => { vp.scrollLeft = 0; goTo(i); }));
  return { goTo, dragged: () => moved > 6, get index() { return cur; } };
}
