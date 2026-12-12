export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);

/** Size a canvas to its CSS box with a capped DPR and keep it in sync. */
export function fitCanvas(canvas, { dpr = () => Math.min(devicePixelRatio || 1, 2), onResize } = {}) {
  const ctx = canvas.getContext('2d');
  const view = { ctx, w: 0, h: 0 };
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const d = dpr();
    view.w = Math.max(1, r.width); view.h = Math.max(1, r.height);
    canvas.width = Math.round(view.w * d); canvas.height = Math.round(view.h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    onResize && onResize(view);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  return view;
}

export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
