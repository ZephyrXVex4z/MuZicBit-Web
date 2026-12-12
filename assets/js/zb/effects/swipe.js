// TC·05 Swipe between cards — from EFFECT LAB touch.js › swipe().
// Cards are stacked (translateY(i*10px) scale(1-i*.05)); the top card follows the
// finger/mouse with rotation (dx * .08deg) and a stamp that fades in by dx/threshold.
// Past the threshold it flings away (translate(±140%,-10%) rotate(±30deg)); otherwise it
// springs back (cubic-bezier(.34,1.56,.64,1)). Portfolio variant: the deck is endless —
// a flung card rejoins the bottom, and "Anterior" brings the last one back on top.
import { $$, clamp } from '../core/dom.js';
import { env } from '../core/env.js';

export function swipeDeck(stack, { threshold = 90, onChange } = {}) {
  let order = $$('.swipe-card', stack); // order[0] = top
  let busy = false;
  const layout = (instant = false) => {
    order.forEach((c, i) => {
      c.style.transition = instant || env.reduced ? 'none' : 'transform .35s cubic-bezier(.16,1,.3,1), opacity .35s';
      c.style.transform = `translateY(${Math.min(i, 3) * 10}px) scale(${1 - Math.min(i, 3) * 0.05})`;
      c.style.opacity = i > 3 ? 0 : 1;
      c.style.zIndex = 20 - i;
      c.style.pointerEvents = i === 0 ? 'auto' : 'none';
      c.setAttribute('aria-hidden', String(i !== 0));
      c.inert = i !== 0;
    });
    onChange && onChange(order[0], order);
  };
  const stamps = (c, v) => $$('.stamp', c).forEach((s) => (s.style.opacity = v));
  const fling = (c, dir) => {
    if (busy) return; busy = true;
    stamps(c, 1);
    c.style.pointerEvents = 'none';
    c.style.transition = 'transform .45s cubic-bezier(.3,.7,.4,1), opacity .45s';
    c.style.transform = `translate(${dir * 140}%, -10%) rotate(${dir * 30}deg)`; c.style.opacity = 0;
    order = order.slice(1).concat(c);
    // re-stack the rest immediately, then send the flung card to the back
    order.slice(0, -1).forEach((o, i) => { o.style.transition = 'transform .35s cubic-bezier(.16,1,.3,1)'; o.style.transform = `translateY(${Math.min(i, 3) * 10}px) scale(${1 - Math.min(i, 3) * 0.05})`; o.style.zIndex = 20 - i; });
    setTimeout(() => { stamps(c, 0); layout(); busy = false; }, env.reduced ? 10 : 460);
  };
  const back = () => {
    if (busy) return; busy = true;
    const c = order[order.length - 1];
    order = [c].concat(order.slice(0, -1));
    c.style.transition = 'none'; c.style.zIndex = 30; c.style.opacity = 0;
    c.style.transform = 'translate(-140%, -10%) rotate(-30deg)';
    c.getBoundingClientRect();
    layout();
    setTimeout(() => (busy = false), env.reduced ? 10 : 360);
  };
  function bind(c) {
    let sx = 0, sy = 0, dx = 0, dy = 0, on = false;
    c.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button')) return;
      on = true; sx = e.clientX; sy = e.clientY; dx = dy = 0; c.setPointerCapture(e.pointerId); c.style.transition = 'none';
    });
    c.addEventListener('pointermove', (e) => {
      if (!on) return; dx = e.clientX - sx; dy = e.clientY - sy;
      c.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx * 0.08}deg)`;
      c.querySelector('.stamp--r').style.opacity = clamp(dx / threshold, 0, 1);
      c.querySelector('.stamp--l').style.opacity = clamp(-dx / threshold, 0, 1);
    });
    const end = () => {
      if (!on) return; on = false;
      if (Math.abs(dx) > threshold) fling(c, Math.sign(dx));
      else { c.style.transition = 'transform .5s cubic-bezier(.34,1.56,.64,1)'; c.style.transform = 'none'; stamps(c, 0); }
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  }
  order.forEach(bind);
  stack.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); fling(order[0], 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); fling(order[0], -1); }
  });
  layout(true);
  return { next: () => fling(order[0], -1), prev: back, get top() { return order[0]; } };
}
