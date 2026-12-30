import { hasOwnContent, initialContent } from "../brands/index.js";
import { renderPage } from "../render-page.js";
import { withImageUrls } from "./_lib/images.js";
import { readContent } from "./_lib/store.js";

const UNAVAILABLE = `<!DOCTYPE html>
<html lang="es">
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width" />
  <title>Página no disponible</title>
  <p style="font: 1.25rem system-ui; margin: 20vh auto; max-width: 30ch">
    Esta página no está disponible en este momento. Probá de nuevo en unos minutos.
  </p>
</html>`;

const html = (content, headers) =>
  new Response(renderPage(content), { headers: { "Content-Type": "text/html; charset=utf-8", ...headers } });

export async function GET() {
  try {
    const { content } = await readContent();
    return html(withImageUrls(content), {
      "Cache-Control": "public, max-age=0, must-revalidate",
      // La CDN responde casi todo; al guardar en el admin se purga por tag
      "Vercel-CDN-Cache-Control": "public, max-age=300, stale-while-revalidate=86400",
      "Vercel-Cache-Tag": "page",
    });
  } catch (err) {
    console.error("No se pudo leer el contenido", err);
    if (hasOwnContent) return html(initialContent, { "Cache-Control": "no-store" });
    // Sin respaldo propio es mejor avisar que mostrar la página de ejemplo
    return new Response(UNAVAILABLE, {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "60" },
    });
  }
}
