// TC·02 Press feedback — from EFFECT LAB touch.js › press().
// `.is-down` is applied on pointerdown (instant, before click fires) and removed on
// up / leave / cancel / blur. CSS maps it to scale + surface + shadow changes.
// Keyboard: Space/Enter press and release the same way. Delegated on `.press`.
export function initPress(root = document) {
  let current = new Set();
  const up = () => { current.forEach((el) => el.classList.remove('is-down')); current.clear(); };
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.press');
    if (!el || el.disabled) return;
    el.classList.add('is-down'); current.add(el);
  }, { passive: true });
  ['pointerup', 'pointercancel', 'dragstart'].forEach((ev) => root.addEventListener(ev, up, { passive: true }));
  root.addEventListener('pointerout', (e) => { const el = e.target.closest?.('.press'); if (el && !el.contains(e.relatedTarget)) { el.classList.remove('is-down'); current.delete(el); } });
  root.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { const el = e.target.closest?.('.press'); if (el) { el.classList.add('is-down'); current.add(el); } } });
  root.addEventListener('keyup', up);
  addEventListener('blur', up);
}
