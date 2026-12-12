#!/usr/bin/env node
// MuZicBit — genera MZB/versions.json a partir de las carpetas MZB/MZB-x.x.x/
// y el manifiesto de avisos de actualización version.json que consulta la app.
//
//   node tools/scan-versions.mjs            # escanea y escribe el índice
//   node tools/scan-versions.mjs --check    # falla (código 1) si el índice no está al día
//   node tools/scan-versions.mjs --dry      # muestra el resultado sin escribir
//
// Reglas:
//   · Cada carpeta cuyo nombre cumple MZB-<mayor>.<menor>.<parche>[-sufijo] es una versión.
//   · Cada *.apk dentro de esa carpeta es un archivo descargable (tamaño y SHA-256 reales).
//   · Metadatos opcionales en MZB/MZB-x.x.x/release.json (fecha, canal, notas, etiquetas
//     de cada APK, enlaces externos). Nunca se inventan: si no existen, quedan en null.
//   · Los metadatos ya escritos a mano en versions.json se conservan.
//   · Ninguna versión se elimina del índice: si su carpeta desaparece, queda con
//     "files": [] y el sitio la muestra como «sin archivos disponibles».
//   · version.json (raíz del sitio) se genera desde la versión estable más reciente que
//     tenga "versionCode" en su release.json, usando data/site.json → update.pageUrl.
//     Si ninguna versión lo cumple, el version.json existente se conserva sin tocar.
//   · Sin dependencias: sólo Node.js ≥ 18.
import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MZB = join(ROOT, 'MZB');
const OUT = join(MZB, 'versions.json');
const UPD = join(ROOT, 'version.json');
const SITE = join(ROOT, 'data', 'site.json');
const DIR_RE = /^MZB-(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;
const args = new Set(process.argv.slice(2));
const MiB = 1024 * 1024;

const cmp = (a, b) => {
  const x = DIR_RE.exec(a), y = DIR_RE.exec(b);
  for (let i = 1; i <= 3; i++) if (+x[i] !== +y[i]) return +y[i] - +x[i];
  if ((x[4] || '') === (y[4] || '')) return 0;
  if (!x[4]) return -1; if (!y[4]) return 1;
  return y[4].localeCompare(x[4], undefined, { numeric: true });
};
const sha256 = (p) => new Promise((ok, ko) => { const h = createHash('sha256'); createReadStream(p).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', ko); });
const readJSON = async (p, fb) => { try { return JSON.parse(await readFile(p, 'utf8')); } catch (e) { if (existsSync(p)) throw new Error(`JSON inválido en ${p}: ${e.message}`); return fb; } };
const pick = (...xs) => xs.find((x) => x !== undefined && x !== null && x !== '') ?? null;

const prev = await readJSON(OUT, { schema: 1, versions: [] });
const prevMap = new Map((prev.versions || []).map((v) => [v.id, v]));
const warnings = [];

const dirs = existsSync(MZB) ? (await readdir(MZB, { withFileTypes: true })).filter((d) => d.isDirectory() && DIR_RE.test(d.name)).map((d) => d.name) : [];
const ignored = existsSync(MZB) ? (await readdir(MZB, { withFileTypes: true })).filter((d) => d.isDirectory() && !DIR_RE.test(d.name)).map((d) => d.name) : [];
ignored.forEach((n) => warnings.push(`Carpeta ignorada (no cumple MZB-x.x.x): MZB/${n}/`));

const versions = new Map();
for (const id of dirs) {
  const folder = join(MZB, id);
  const old = prevMap.get(id) || {};
  const rel = await readJSON(join(folder, 'release.json'), {});
  const relFiles = rel.files || {};
  const oldFiles = new Map((old.files || []).map((f) => [f.file, f]));
  const files = [];
  const apks = (await readdir(folder, { withFileTypes: true })).filter((e) => e.isFile() && /\.apk$/i.test(e.name)).map((e) => e.name).sort();
  for (const file of apks) {
    const p = join(folder, file); const st = await stat(p);
    if (st.size === 0) { warnings.push(`Omitido (archivo vacío): MZB/${id}/${file}`); continue; }
    if (st.size > 25 * MiB) warnings.push(`MZB/${id}/${file} pesa ${(st.size / MiB).toFixed(1)} MiB: Cloudflare Pages no admite archivos de más de 25 MiB (usa "url" externo en release.json).`);
    if (st.size > 100 * MiB) warnings.push(`MZB/${id}/${file} supera 100 MiB: GitHub bloquea archivos de ese tamaño.`);
    const o = oldFiles.get(file) || {}, r = relFiles[file] || {};
    files.push({ file, path: `MZB/${id}/${file}`, label: pick(r.label, o.label), variant: pick(r.variant, o.variant), size: st.size, sha256: await sha256(p) });
  }
  // APK alojados fuera (p. ej. GitHub Releases) declarados en release.json con "url"
  for (const [file, r] of Object.entries(relFiles)) {
    if (!r?.url || files.some((f) => f.file === file)) continue;
    const o = oldFiles.get(file) || {};
    files.push({ file, url: r.url, label: pick(r.label, o.label), variant: pick(r.variant, o.variant), size: pick(r.size, o.size), sha256: pick(r.sha256, o.sha256) });
  }
  if (!files.length) warnings.push(`MZB/${id}/ no contiene APK: se mostrará como «sin archivos disponibles».`);
  versions.set(id, {
    id, version: id.slice(4),
    date: pick(rel.date, old.date), channel: pick(rel.channel, old.channel),
    title: pick(rel.title, old.title), description: pick(rel.description, old.description),
    changes: rel.changes || old.changes || [], minAndroid: pick(rel.minAndroid, old.minAndroid),
    versionCode: Number.isInteger(rel.versionCode) && rel.versionCode > 0 ? rel.versionCode : (old.versionCode ?? null),
    minSupportedVersionCode: Number.isInteger(rel.minSupportedVersionCode) && rel.minSupportedVersionCode > 0 ? rel.minSupportedVersionCode : (old.minSupportedVersionCode ?? null),
    updateApk: pick(rel.updateApk, old.updateApk),
    extra: { ...(old.extra || {}), ...(rel.extra || {}) },
    files,
  });
}
// Conservar versiones antiguas aunque su carpeta ya no exista
for (const [id, old] of prevMap) {
  if (versions.has(id) || !DIR_RE.test(id)) continue;
  const external = (old.files || []).filter((f) => f.url);
  versions.set(id, { ...old, files: external });
  warnings.push(`MZB/${id}/ ya no existe: la versión se conserva en el índice${external.length ? ' con sus enlaces externos' : ' sin archivos'}.`);
}

const list = [...versions.values()].sort((a, b) => cmp(a.id, b.id));
const body = { schema: 1, versions: list };
const same = JSON.stringify({ schema: 1, versions: prev.versions || [] }) === JSON.stringify(body);
const out = JSON.stringify({ ...body, generated: same && prev.generated ? prev.generated : new Date().toISOString() }, null, 2) + '\n';

// ---------- version.json para los avisos de actualización de la app ----------
// Formato y reglas de AppUpdateModels.kt: versionCode (>0) y versionName obligatorios,
// pageUrl obligatoria y en el mismo host HTTPS que version.json; apkUrl opcional (mismo host);
// la instalación desde la app sólo se ofrece si hay apkUrl + sha256 + sizeBytes.
const site = await readJSON(SITE, {});
const pageUrl = site?.update?.pageUrl || null;
let manifest = null;
if (!pageUrl || !/^https:\/\//i.test(pageUrl)) {
  warnings.push('data/site.json no define update.pageUrl (https://…): version.json no se genera.');
} else {
  const host = new URL(pageUrl).host;
  const v = list.find((x) => x.channel === 'stable' && x.versionCode);
  if (!v) warnings.push('Ninguna versión estable tiene "versionCode" en su release.json: version.json se conserva como está.');
  else {
    const f = (v.updateApk && v.files.find((x) => x.file === v.updateApk)) || (v.files.length === 1 ? v.files[0] : null);
    if (v.files.length > 1 && !f) warnings.push(`MZB/${v.id}/ tiene varios APK y release.json no indica "updateApk": version.json enviará a la página sin enlace directo.`);
    let apkUrl = '';
    if (f) {
      const u = new URL(f.url || f.path, pageUrl);
      if (u.protocol === 'https:' && u.host === host) apkUrl = u.href;
      else warnings.push(`El APK ${f.file} no está en ${host}: la app no lo aceptaría, se omite apkUrl.`);
    }
    const notes = [v.description, ...(v.changes || []).map((c) => `• ${c}`)].filter(Boolean).join('\n');
    manifest = {
      versionCode: v.versionCode,
      versionName: v.version,
      pageUrl,
      ...(apkUrl ? { apkUrl } : {}),
      ...(apkUrl && f.sha256 ? { sha256: f.sha256 } : {}),
      ...(apkUrl && f.size ? { sizeBytes: f.size } : {}),
      ...(v.minSupportedVersionCode ? { minSupportedVersionCode: v.minSupportedVersionCode } : {}),
      ...(v.date ? { releasedAt: v.date } : {}),
      ...(notes ? { releaseNotes: notes } : {}),
    };
  }
}
const updOut = manifest ? JSON.stringify(manifest, null, 2) + '\n' : null;
const updPrev = existsSync(UPD) ? await readFile(UPD, 'utf8') : null;
const updSame = !updOut || updOut === updPrev;

warnings.forEach((w) => console.warn('aviso:', w));
console.log(`${list.length} versión(es), ${list.reduce((n, v) => n + v.files.length, 0)} APK.`);
if (args.has('--check')) {
  if (!same) console.error('versions.json no está al día. Ejecuta: node tools/scan-versions.mjs');
  if (!updSame) console.error('version.json no está al día. Ejecuta: node tools/scan-versions.mjs');
  process.exit(same && updSame ? 0 : 1);
}
if (args.has('--dry')) { process.stdout.write(out); if (updOut) process.stdout.write('\n// version.json\n' + updOut); process.exit(0); }
if (same) console.log('Sin cambios en MZB/versions.json.');
else { await writeFile(OUT, out); console.log('Escrito MZB/versions.json'); }
if (updOut && !updSame) { await writeFile(UPD, updOut); console.log(`Escrito version.json → ${manifest.versionName} (versionCode ${manifest.versionCode})`); }
