// CD·08 Flip card — from EFFECT LAB cards.js › flip.
// The card is a toggle (role=button, aria-pressed); toggling rotates `.flip-inner` 180° in
// preserve-3d with a spring curve and hidden backfaces. Works with tap, click,
// Enter and Space. `guard()` lets a parent (the carousel) veto flips after a drag.
export function flip(card, { guard = () => true } = {}) {
  const toggle = () => {
    const on = card.getAttribute('aria-pressed') !== 'true';
    card.setAttribute('aria-pressed', String(on));
    card.classList.toggle('is-flipped', on);
  };
  card.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;      // links on the back face navigate normally
    if (!guard()) return;
    toggle();
  });
  if (card.tagName !== 'BUTTON') card.addEventListener('keydown', (e) => {
    if (e.target !== card || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault(); toggle();
  });
  return { toggle, reset() { card.setAttribute('aria-pressed', 'false'); card.classList.remove('is-flipped'); } };
}
