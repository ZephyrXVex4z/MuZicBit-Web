# /MZB — versiones de MuZicBit

Cada versión vive en su propia carpeta y nunca se sobrescribe:

```
MZB/
├── versions.json          ← índice que lee la web (generado)
├── MZB-1.0.0/
│   ├── <tu-apk>.apk
│   └── release.json       ← opcional: notas y metadatos
└── MZB-1.1.0/
    ├── <apk-variante-1>.apk
    ├── <apk-variante-2>.apk
    └── release.json
```

Nombres válidos de carpeta: `MZB-<mayor>.<menor>.<parche>` y, opcionalmente, un sufijo
(`MZB-1.3.0-beta.1`). Las versiones con sufijo se ordenan por debajo de la estable.

## release.json (opcional, todos los campos son opcionales)

```json
{
  "date": "AAAA-MM-DD",
  "channel": "stable",
  "title": "Título corto de la versión",
  "description": "Descripción breve.",
  "changes": ["Cambio 1", "Cambio 2"],
  "minAndroid": "8.0",
  "versionCode": 12,
  "minSupportedVersionCode": 0,
  "updateApk": "nombre-exacto.apk",
  "extra": { "Clave": "Valor que quieras mostrar" },
  "files": {
    "nombre-exacto.apk": { "label": "Texto visible para esta variante", "variant": "arm64-v8a" },
    "apk-grande.apk": { "url": "https://…/apk-grande.apk", "size": 52428800, "sha256": "…" }
  }
}
```

- `channel: "stable"` es lo único que activa la insignia «Última estable». Sin ese dato,
  la web sólo marca la versión como «Más reciente».
- `url` sirve para APK alojados fuera del sitio (Cloudflare Pages no admite archivos
  de más de 25 MiB; GitHub bloquea los de más de 100 MiB).
- Si un campo no existe, la web simplemente no lo muestra. No se inventa nada.
- `versionCode` (entero del APK compilado) activa el aviso de actualización en la app:
  el script escribe `version.json` desde la versión estable más reciente que lo tenga.
  `updateApk` elige qué APK descarga la app cuando hay varias variantes.

Después de añadir o cambiar archivos ejecuta `node tools/scan-versions.mjs`
(o deja que lo haga la acción de GitHub).
