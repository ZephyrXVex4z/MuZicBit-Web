# MuZicBit — sitio oficial y centro de descargas

Sitio estático (HTML5 + CSS3 + JavaScript modular, sin dependencias ni backend) para
MuZicBit, reproductor de música offline Hi-Res para Android. Compatible con
GitHub Pages y Cloudflare Pages.

## Estructura

```
/
├── index.html              Página única: hero, características, descargas, instalación,
│                           historial, acerca de, preguntas frecuentes y contacto
├── version.json            Aviso de actualización que consulta la app (lo genera el script)
├── 404.html
├── site.webmanifest · robots.txt · _headers (Cloudflare) · .nojekyll (GitHub Pages)
├── assets/
│   ├── css/  base.css (tokens, botones, controles) · layout.css (barra, hero, rejilla,
│   │         pie, cajón de ajustes) · components.css (paneles demo, insignias, avisos,
│   │         efectos) · site.css (secciones y centro de descargas)
│   ├── js/   main.js · releases.js · zb/ (kit de efectos: core/ effects/ modules/, Apache-2.0)
│   ├── img/  og-muzicbit.png
│   └── icons/ favicon.svg · favicon-48.png · icon-192/512.png · apple-touch-icon.png
├── data/site.json          URL pública del sitio (update.pageUrl) y canales de contacto
├── MZB/
│   ├── versions.json       Índice de versiones (lo genera el script)
│   ├── README.md           Formato de carpetas y de release.json
│   └── MZB-x.x.x/          Una carpeta por versión con sus APK reales
├── tools/scan-versions.mjs Genera MZB/versions.json y version.json escaneando MZB/
└── .github/workflows/versions.yml  Regenera ambos archivos en cada push
```

## Publicar una versión

1. Crea la carpeta `MZB/MZB-1.2.0/` y copia dentro el APK o los APK de esa versión.
   No borres ni sobrescribas las carpetas anteriores.
2. Opcional: añade `MZB/MZB-1.2.0/release.json` con fecha, canal (`"stable"`),
   descripción, cambios y etiquetas por APK (ver `MZB/README.md`).
3. Ejecuta `node tools/scan-versions.mjs` (Node 18+). Calcula tamaño y SHA-256 de cada
   APK, ordena por versión (la más nueva primero) y conserva todo lo anterior.
   En GitHub la acción incluida lo hace sola al subir los archivos.
4. Publica. La web lee el índice y comprueba cada APK con una petición HEAD:
   si un archivo no existe o está vacío, no aparece como descargable.

### Cómo se leen las versiones

- **Con listado de directorio** (nginx `autoindex`, Apache, `python -m http.server`):
  la web descubre las carpetas `MZB-x.x.x/` y sus `.apk` automáticamente y los fusiona
  con el índice.
- **GitHub Pages / Cloudflare Pages** (no listan directorios): la fuente es
  `MZB/versions.json`, generado por el script o por la acción.

### Límites de tamaño

- Cloudflare Pages: máximo 25 MiB por archivo.
- GitHub: bloquea archivos de más de 100 MiB.

Si un APK los supera, el script avisa. En ese caso aloja el archivo fuera (por ejemplo
en GitHub Releases o R2) y declara su `url` en `release.json`; la web lo mostrará igual.

## Avisos de actualización en la app (version.json)

La app consulta `https://musicfile.site/MuZicBit/version.json`, así que este sitio debe
publicarse en `https://musicfile.site/MuZicBit/` (la raíz del repo es esa carpeta).
El valor está en `data/site.json` → `update.pageUrl`.

El script genera `version.json` desde la **versión estable más reciente** cuyo
`release.json` incluya `"versionCode"` (el mismo número entero con el que compilaste el
APK, variable `VERSION_CODE`). Campos que produce, con las reglas de la app:

| Campo | Origen |
|---|---|
| `versionCode` | `release.json` → `versionCode` (obligatorio, > 0) |
| `versionName` | nombre de la carpeta (`MZB-1.2.0` → `1.2.0`) |
| `pageUrl` | `data/site.json` → `update.pageUrl` (obligatorio, mismo host) |
| `apkUrl`, `sha256`, `sizeBytes` | el APK de esa versión; si hay varios, el indicado en `"updateApk"` |
| `minSupportedVersionCode` | `release.json` (opcional; fuerza la actualización por debajo de ese número) |
| `releasedAt`, `releaseNotes` | `date`, `description` y `changes` |

Si ninguna versión cumple los requisitos, el `version.json` actual se conserva tal cual.
El incluido ahora corresponde a los valores por defecto del proyecto (`versionCode 1`,
`1.0.1`) y no anuncia ninguna actualización. Con `apkUrl`, `sha256` y `sizeBytes` la app
permite instalar desde dentro (modo Avanzado); sin ellos, abre la página.

## Despliegue

- **GitHub Pages**: Settings → Pages → Deploy from branch (raíz). Para un sitio de
  proyecto (`usuario.github.io/repo/`), todo funciona con rutas relativas excepto
  `404.html`, que usa rutas absolutas (`/`).
- **Cloudflare Pages**: sin framework; comando de build `node tools/scan-versions.mjs`
  (opcional) y directorio de salida `/`.

## Datos pendientes (no inventados)

- APK reales y notas de cada versión.
- Canales de contacto: edita `data/site.json`:
  `{"contact":[{"type":"Correo","label":"…","url":"mailto:…"}]}`.
- Dominio definitivo: añade `<link rel="canonical">`, `og:url`, URL absoluta en
  `og:image` y `Sitemap:` en `robots.txt`.

## Efectos

Ver [EFECTOS.md](EFECTOS.md).
