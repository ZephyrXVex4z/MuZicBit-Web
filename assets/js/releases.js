// MuZicBit — fuente de datos del centro de descargas.
//
// Orden de resolución:
//   1. MZB/versions.json (índice mantenido por tools/scan-versions.mjs).
//   2. Si el servidor expone un listado de directorio en /MZB/ (nginx autoindex,
//      Apache, `python -m http.server`…), se leen las carpetas MZB-x.x.x/ y sus .apk
//      y se fusionan con el índice. GitHub Pages y Cloudflare Pages no listan
//      directorios, así que allí el JSON es la única fuente.
//   3. Cada archivo se comprueba con HEAD: si no existe (404/410/error) no se muestra.
//      El tamaño se toma del índice o, si falta, de Content-Length.

export const BASE = 'MZB/';
export const DIR_RE = /^MZB-(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

export function parseVer(id) {
  const m = DIR_RE.exec(id); if (!m) return null;
  return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] || '' };
}
export function cmpVer(a, b) { // descendente: la más nueva primero
  const x = parseVer(a), y = parseVer(b);
  if (!x || !y) return String(b).localeCompare(String(a));
  for (const k of ['major', 'minor', 'patch']) if (x[k] !== y[k]) return y[k] - x[k];
  if (x.pre === y.pre) return 0;
  if (!x.pre) return -1; if (!y.pre) return 1;          // estable > pre-release
  return y.pre.localeCompare(x.pre, undefined, { numeric: true });
}

const ABI_RE = /(arm64-v8a|armeabi-v7a|x86_64|x86|universal)/i;
export const abiOf = (name) => (ABI_RE.exec(name) || [])[1] || null;

function normFile(f, id) {
  if (typeof f === 'string') f = { file: f };
  const file = f.file || f.name || (f.path || f.url || '').split('/').pop();
  if (!file) return null;
  return {
    file,
    path: f.url || f.path || `${BASE}${id}/${file}`,
    external: !!f.url,
    label: f.label || null,
    variant: f.variant || null,
    size: Number.isFinite(f.size) ? f.size : null,
    sha256: f.sha256 || null,
  };
}
function normVersion(v) {
  const id = v.id || (v.version ? `MZB-${v.version}` : null);
  if (!id || !parseVer(id)) return null;
  return {
    id,
    version: v.version || id.slice(4),
    date: v.date || null,
    channel: v.channel || null,
    title: v.title || null,
    description: v.description || null,
    changes: Array.isArray(v.changes) ? v.changes : [],
    minAndroid: v.minAndroid || null,
    extra: v.extra && typeof v.extra === 'object' ? v.extra : {},
    files: (v.files || []).map((f) => normFile(f, id)).filter(Boolean),
  };
}

async function fetchJSON(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// Listado de directorio HTML → nombres de enlaces
async function listDir(url) {
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok || !/text\/html/i.test(r.headers.get('content-type') || '')) return null;
    const html = await r.text();
    // Una página normal (p. ej. el index.html servido como fallback SPA) no es un listado
    if (/<main|data-hero|<script/i.test(html) && !/Index of|Directory listing/i.test(html)) return null;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return [...doc.querySelectorAll('a[href]')].map((a) => decodeURIComponent(a.getAttribute('href').split('?')[0]).replace(/^\.\//, '')).filter((h) => h && !h.startsWith('..') && !h.startsWith('/') && !/^[a-z]+:/i.test(h));
  } catch { return null; }
}
async function discover() {
  const top = await listDir(BASE);
  if (!top) return null;
  const dirs = [...new Set(top.map((h) => h.replace(/\/$/, '')).filter((h) => DIR_RE.test(h)))];
  const out = await Promise.all(dirs.map(async (id) => {
    const files = (await listDir(`${BASE}${id}/`)) || [];
    return { id, files: files.filter((f) => /\.apk$/i.test(f) && !f.includes('/')).map((file) => ({ file })) };
  }));
  return out;
}

async function head(url) {
  try {
    const r = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
    if (r.ok) { const cl = r.headers.get('content-length'); if (cl !== null && +cl === 0) return { ok: false }; const n = +cl; return { ok: true, size: n > 0 ? n : null }; } // archivos vacíos = no descargables
    if (r.status === 405 || r.status === 501) return { ok: true, size: null }; // HEAD no permitido: se confía en el índice
    return { ok: false };
  } catch { return { ok: false }; }
}
async function pool(items, n, fn) {
  const res = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; res[k] = await fn(items[k]); } }));
  return res;
}

export async function loadReleases() {
  let index = null, indexErr = null;
  try { index = await fetchJSON(`${BASE}versions.json`); } catch (e) { indexErr = e; }
  const listed = await discover();
  if (!index && !listed) throw indexErr || new Error('Sin datos');

  const map = new Map();
  for (const raw of index?.versions || []) { const v = normVersion(raw); if (v) map.set(v.id, v); }
  if (listed) for (const d of listed) {
    const v = map.get(d.id) || normVersion({ id: d.id, files: [] });
    for (const f of d.files) if (!v.files.some((x) => x.file === f.file)) v.files.push(normFile(f, d.id));
    map.set(d.id, v);
  }

  // Comprobación de existencia: los APK inexistentes no se muestran
  const all = [...map.values()].flatMap((v) => v.files.filter((f) => !f.external).map((f) => ({ v, f })));
  const checks = await pool(all, 6, ({ f }) => head(f.path));
  const missing = new Set();
  all.forEach(({ f }, i) => { const c = checks[i]; if (!c.ok) missing.add(f); else if (f.size == null && c.size) f.size = c.size; });
  for (const v of map.values()) {
    v.hidden = v.files.filter((f) => missing.has(f)).length;
    v.files = v.files.filter((f) => !missing.has(f));
  }

  const versions = [...map.values()].sort((a, b) => cmpVer(a.id, b.id));
  // «Última estable» sólo si está confirmada en los datos (channel: "stable")
  const stable = versions.find((v) => v.channel === 'stable' && v.files.length) || null;
  return { versions, stable, latest: versions.find((v) => v.files.length) || null, source: listed ? (index ? 'versions.json + directorio' : 'directorio') : 'versions.json', site: index?.site || null };
}

export function fmtSize(n) {
  if (!Number.isFinite(n) || n <= 0) return null;
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n >= 100 || i === 0 ? 0 : 1)} ${u[i]}`;
}
export function fmtDate(s) {
  if (!s) return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + 'T12:00:00' : s);
  return isNaN(d) ? s : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
}
