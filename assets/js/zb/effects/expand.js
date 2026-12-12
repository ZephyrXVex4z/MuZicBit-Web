// CD·09 Expandable card — from EFFECT LAB cards.js › expand (FLIP technique).
// First: measure the source card. Last: lay out the open panel. Invert: transform the
// panel back onto the card's rect. Play: animate to identity (650 ms). The content is
// counter-scaled during the morph so text never stretches. Escape / backdrop / close
// button collapse it back into the originating card; focus returns to it.
import { env } from '../core/env.js';

export function expandable(panel, { backdrop, onOpen, onClose } = {}) {
  let source = null, anim = null, open = false;
  const inner = panel.firstElementChild;
  const dur = () => (env.reduced ? 1 : 650);
  const ease = 'cubic-bezier(.16,1,.3,1)';

  function invert(from, to) {
    const sx = from.width / to.width, sy = from.height / to.height;
    return { t: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${sx}, ${sy})`, c: `scale(${1 / sx}, ${1 / sy})` };
  }
  function show(card) {
    if (open) return;
    source = card; open = true;
    onOpen && onOpen(card);
    const first = card.getBoundingClientRect();                 // F
    panel.hidden = false; backdrop && (backdrop.hidden = false);
    document.documentElement.classList.add('has-modal');
    const last = panel.getBoundingClientRect();                 // L
    const { t, c } = invert(first, last);                       // I
    card.classList.add('is-source'); card.querySelector('[aria-expanded]')?.setAttribute('aria-expanded', 'true');
    panel.style.transformOrigin = '0 0'; inner.style.transformOrigin = '0 0';
    anim?.cancel();
    anim = panel.animate([{ transform: t, borderRadius: '22px' }, { transform: 'none', borderRadius: '30px' }], { duration: dur(), easing: ease }); // P
    inner.animate([{ transform: c, opacity: 0 }, { transform: 'none', opacity: 0, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: dur(), easing: ease });
    backdrop?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur() * 0.7, easing: 'ease-out' });
    panel.classList.add('is-open');
    requestAnimationFrame(() => panel.querySelector('[data-close]')?.focus({ preventScroll: true }));
  }
  function hide() {
    if (!open) return;
    open = false;
    const card = source;
    const first = panel.getBoundingClientRect();
    const target = card.getBoundingClientRect();
    const { t } = invert(target, first);
    anim?.cancel();
    inner.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur() * 0.3, fill: 'forwards' });
    backdrop?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur() * 0.6, fill: 'forwards' });
    anim = panel.animate([{ transform: 'none', borderRadius: '30px' }, { transform: t, borderRadius: '22px' }], { duration: dur() * 0.85, easing: ease, fill: 'forwards' });
    anim.onfinish = () => {
      panel.hidden = true; backdrop && (backdrop.hidden = true);
      anim.cancel(); inner.getAnimations().forEach((a) => a.cancel()); backdrop?.getAnimations().forEach((a) => a.cancel());
      panel.classList.remove('is-open');
      card.classList.remove('is-source'); card.querySelector('[aria-expanded]')?.setAttribute('aria-expanded', 'false');
      document.documentElement.classList.remove('has-modal');
      (card.querySelector('[aria-expanded]') || card).focus({ preventScroll: true });
      onClose && onClose(card);
    };
  }
  panel.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) hide(); });
  backdrop?.addEventListener('click', hide);
  addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') hide();
    if (e.key === 'Tab') { // keep focus inside the open panel
      const f = [...panel.querySelectorAll('a[href], button:not([disabled])')];
      if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
  return { show, hide, get open() { return open; } };
}
