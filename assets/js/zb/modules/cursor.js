// Cursor personalizado — portado de Zephyr Blows (js/modules/cursor.js, estilo «anillo»).
// Punto que sigue al puntero al instante y anillo con retardo (lerp); el anillo crece
// sobre elementos interactivos y se contrae al pulsar. Sólo con ratón/trackpad y sin
// «reducir movimiento»: en Android no existe y no consume nada.
import { addTask } from '../core/loop.js';
import { env } from '../core/env.js';

export function customCursor() {
  if (!env.fine) return null;
  const root = document.createElement('div'); root.className = 'cursor is-hidden'; root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '<span class="cursor__ring"></span><span class="cursor__dot"></span>';
  document.body.append(root); document.documentElement.classList.add('has-custom-cursor');
  const dot = root.lastChild, ring = root.firstChild;
  const p = { x: -100, y: -100 }, r = { x: -100, y: -100 };
  const HOVER = 'a, button, [role="button"], summary, label, input, select, .swatch, [data-open]';
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; p.x = e.clientX; p.y = e.clientY; root.classList.remove('is-hidden'); root.classList.toggle('is-hover', !!e.target.closest?.(HOVER)); }, { passive: true });
  addEventListener('pointerdown', () => root.classList.add('is-down'));
  addEventListener('pointerup', () => root.classList.remove('is-down'));
  document.addEventListener('pointerleave', () => root.classList.add('is-hidden'));
  const task = addTask('cursor', () => {
    r.x += (p.x - r.x) * 0.2; r.y += (p.y - r.y) * 0.2;
    dot.style.transform = `translate3d(${p.x}px,${p.y}px,0)`; ring.style.transform = `translate3d(${r.x}px,${r.y}px,0)`;
  }, { respectReduced: false });
  return { destroy() { task.remove(); root.remove(); document.documentElement.classList.remove('has-custom-cursor'); } };
}
