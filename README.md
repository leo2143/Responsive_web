# Linktree base

Página de enlaces para cualquier marca. Los enlaces, la marca y el diseño se editan en `/admin`, que no está enlazado desde el sitio.

Un solo repo y **un proyecto de Vercel por marca**: cada uno tiene su link, su contraseña y su contenido. Un cambio en el código llega a todas las marcas; un cambio en el admin, solo a la suya.

## Agregar una marca

1. En Vercel, crear un proyecto nuevo importando este repo.
2. **Storage**: crear un Blob store **privado** y conectarlo al proyecto. Uno por marca.
3. **Settings → Environment Variables**: agregar `ADMIN_PASSWORD` (mínimo 12 caracteres, distinta en cada marca). Cambiarla cierra todas las sesiones.
4. Volver a desplegar y cargar la marca desde `/admin`.

## Desarrollo

```
npm install
npm run dev            # http://localhost:3000, admin en /admin
npm run dev -- cafe    # otra marca, con su propio contenido
npm test
```

`npm run dev` se reinicia solo al cambiar el código. La contraseña local es `clave-local-123`. En local el contenido se guarda en `.local-content-<marca>.json` y `.local-history-<marca>/`; borrarlo vuelve al inicial. `render-page.js` genera la página pública, tanto en el servidor como en la vista previa del admin.

## Contenido e historial

Todo lo de una marca es un JSON (`content-<entorno>.json`). Antes de cada guardado se archiva el anterior en `history-<entorno>/` y se conservan los últimos 10. `api/_lib/store.js` tiene esa lógica; `blob-store.js` y `file-store.js` leen y escriben los archivos en Vercel y en local.

## Estilos

- `styles/page.css`: página pública. Los colores y la fuente llegan como variables; cada opción de `look.js` es una clase.
- `admin/theme.css`: colores del admin, en claro y oscuro.
