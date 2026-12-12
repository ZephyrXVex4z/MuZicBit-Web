// Shared requestAnimationFrame scheduler (from EFFECT LAB core/loop.js).
// Each effect registers a task gated by viewport visibility and tab visibility,
// so off-screen effects cost nothing. Tasks flagged `respectReduced` pause under
// prefers-reduced-motion (ambient motion); interactive tasks keep responding.
import { env, onEnvChange } from './env.js';

const tasks = new Set();
let rafId = 0, last = performance.now(), running = false;

function frame(now) {
  const dt = Math.min(now - last, 64) / 1000; // clamp jumps after tab switch
  last = now;
  for (const t of tasks) {
    if (!t.visible || t.paused) continue;
    t.time += dt;
    try { t.fn(dt, t.time, now); } catch (err) { console.error('[loop]', t.name, err); t.paused = true; }
  }
  rafId = requestAnimationFrame(frame);
}
function start() { if (running) return; running = true; last = performance.now(); rafId = requestAnimationFrame(frame); }
function stop() { running = false; cancelAnimationFrame(rafId); }
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

const io = new IntersectionObserver((entries) => {
  for (const e of entries) for (const t of tasks) if (t.el === e.target) t.visible = e.isIntersecting;
}, { rootMargin: '160px 0px' });

export function addTask(name, fn, { el = null, respectReduced = true } = {}) {
  const t = { name, fn, el, visible: !el, paused: respectReduced && env.reduced, time: 0, respectReduced };
  tasks.add(t);
  if (el) io.observe(el);
  start();
  return {
    pause() { t.paused = true; }, resume() { t.paused = false; },
    remove() { tasks.delete(t); if (el) io.unobserve(el); },
  };
}

onEnvChange(() => { for (const t of tasks) if (t.respectReduced) t.paused = env.reduced; });
