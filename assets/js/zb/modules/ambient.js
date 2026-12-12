// Fondo ambiental «Mesh Gradient» — portado de Zephyr Blows (js/modules/backgrounds.js ›
// BackgroundRenderer, modo 'mesh', usado como capa #ambient de toda la página).
// Cinco gradientes radiales en deriva que se suman (composite 'lighter'); el primero
// sigue al cursor. Se dibuja a media resolución y a frecuencia reducida (40 fps; 20 en
// modo ligero) para que en Android cueste muy poco. En táctil no sigue al dedo y, con
// «reducir movimiento», queda un único fotograma estático.
import { addTask } from '../core/loop.js';
import { env } from '../core/env.js';

const rgb = (hex) => { const h = hex.replace('#', '').trim(); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rand = (a, b) => a + Math.random() * (b - a);

export function ambient(canvas, { colors = () => ['#ffb238', '#5ee7ff', '#ff6b4a'], lite = () => false } = {}) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, t = rand(0, 40), cols = [], acc = 0, drawn = false;
  const mouse = { x: 0, y: 0, active: false };
  const blobs = Array.from({ length: 5 }, (_, i) => ({ px: rand(0, 6), py: rand(0, 6), fx: rand(0.1, 0.3), fy: rand(0.1, 0.3), c: i % 3 }));
  const resize = () => {
    const d = Math.max(0.5, env.dpr * (lite() ? 0.35 : 0.5));
    w = Math.max(1, innerWidth); h = Math.max(1, innerHeight);
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); ctx.setTransform(d, 0, 0, d, 0, 0); drawn = false;
  };
  const readColors = () => { cols = colors().map(rgb); drawn = false; };
  addEventListener('resize', resize, { passive: true }); resize(); readColors();
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; }, { passive: true });
  document.addEventListener('pointerleave', () => (mouse.active = false));
  let enabled = true;
  const frame = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    blobs.forEach((b, i) => {
      let x = w * (0.5 + 0.42 * Math.sin(t * b.fx + b.px)), y = h * (0.5 + 0.42 * Math.cos(t * b.fy + b.py));
      if (mouse.active && i === 0) { x = x * 0.4 + mouse.x * 0.6; y = y * 0.4 + mouse.y * 0.6; }
      const R = Math.max(w, h) * (0.45 + 0.1 * Math.sin(t * 0.3 + i));
      const [r, g, bb] = cols[b.c];
      const gr = ctx.createRadialGradient(x, y, 0, x, y, R);
      gr.addColorStop(0, `rgba(${r},${g},${bb},${0.44})`); gr.addColorStop(1, `rgba(${r},${g},${bb},0)`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    });
    ctx.globalCompositeOperation = 'source-over';
    drawn = true;
  };
  addTask('ambient', (dt) => {
    if (!enabled) return;
    if (env.reduced) { if (!drawn) frame(); return; }
    acc += dt; const step = lite() ? 1 / 20 : 1 / 40;
    if (acc < step) return; t += acc * 0.5; acc = 0; frame();
  }, { respectReduced: false });
  return { refresh: readColors, enable(v) { enabled = v; canvas.style.opacity = v ? '' : '0'; } };
}
