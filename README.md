# Linktree base

Páginas de enlaces para varias marcas, en una sola app. Cada una tiene su link (`/cafe`) o su dominio, y todo se edita en `/admin`, que no está enlazado desde ninguna página.

## Cómo se guarda

- **MongoDB**: `marcas` (link, dominios, contenido) y `versiones` (las últimas 10 de cada marca). Una base por entorno: `linktree_production`, `linktree_preview`.
- **Vercel Blob**: las imágenes (`marcas/<id>/`) y una copia de lo publicado (`publicado-<entorno>/`), que mantiene las páginas online si falla la base.

## Configuración en Vercel

1. **Storage**: un Blob store **privado** conectado al proyecto.
2. **Environment Variables**:
   - `MONGODB_URI`: la conexión a MongoDB.
   - `ADMIN_PASSWORD`: mínimo 12 caracteres. Cambiarla cierra todas las sesiones.
3. Volver a desplegar.

Para que una marca use su propio dominio, agregarlo al proyecto en Vercel y en los ajustes de la marca.

## Desarrollo

```
npm install
npm run dev    # http://localhost:3000, admin en /admin
npm test
```

La contraseña local es `clave-local-123`. `npm run dev` levanta su propio MongoDB (la primera vez lo descarga) y se reinicia solo al cambiar el código. Los datos quedan en `.local-db/` y `.local-files/`; borrarlos vuelve a empezar. Para usar otra base, definir `MONGODB_URI` en `.env.local`.

## Dónde está cada cosa

- `render-page.js`: genera la página pública, tanto en el servidor como en la vista previa.
- `look.js`: opciones de apariencia y temas. Cada opción es una clase de `styles/page.css`.
- `admin/`: el panel (`brands.js`) y el editor (`admin.js`). Sus colores están en `theme.css`.
- `api/_lib/brands.js`: todo lo que se lee o cambia de una marca.
