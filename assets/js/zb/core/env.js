// Environment detection shared by every effect.
// MuZicBit: «reducir movimiento» y «modo ligero» también se controlan desde Ajustes
// (clases html.reduce-motion / html.lite); emitEnv() avisa a los efectos del cambio.
const mq = (q) => window.matchMedia(q);
const reducedMQ = mq('(prefers-reduced-motion: reduce)');
const fineMQ = mq('(hover: hover) and (pointer: fine)');
const root = document.documentElement;
export const hwLite = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

export const env = {
  get reduced() { return reducedMQ.matches || root.classList.contains('reduce-motion'); },
  get fine() { return fineMQ.matches; },        // mouse / trackpad → spotlight + proximity follow the cursor
  get coarse() { return !fineMQ.matches; },     // touch-first → drag & tap interactions
  // Modest devices get lighter canvases (fewer points, lower DPR)
  get lite() { return root.classList.contains('lite'); },
  get dpr() { return Math.min(window.devicePixelRatio || 1, this.lite ? 1.5 : 2); },
};

const listeners = new Set();
export function onEnvChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function emitEnv() { listeners.forEach((fn) => fn(env)); }
[reducedMQ, fineMQ].forEach((m) => m.addEventListener('change', emitEnv));

export function cssVar(name, el = document.documentElement) {
  return getComputedStyle(el).getPropertyValue(name).trim();
}
