import { renderPage } from "../render-page.js";
import { findPublished } from "./_lib/brands.js";
import { brandTag, MISSING_TAG } from "./_lib/cache.js";
import { requestHost } from "./_lib/http.js";

const notice = (title, text) => `<!DOCTYPE html>
<html lang="es">
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width" />
  <meta name="robots" content="noindex" />
  <title>${title}</title>
  <p style="font: 1.25rem system-ui; margin: 20vh auto; padding: 0 20px; max-width: 34ch">${text}</p>
</html>`;

const html = (body, status, headers) =>
  new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate", ...headers },
  });

// "/" muestra la marca dueña del dominio; "/cafe", la marca con ese link
function target(request) {
  const url = new URL(request.url);
  const [, first] = url.pathname.split("/");
  const slug = url.searchParams.get("slug") ?? (first === "api" ? "" : decodeURIComponent(first));
  return slug ? { slug } : { domain: requestHost(request) };
}

export async function GET(request) {
  try {
    const brand = await findPublished(target(request));
    if (!brand) {
      return html(notice("Página no encontrada", "No hay ninguna página en esta dirección."), 404, {
        "Vercel-CDN-Cache-Control": "public, max-age=60",
        "Vercel-Cache-Tag": MISSING_TAG,
      });
    }
    return html(renderPage(brand.content), 200, {
      // La CDN responde casi todo; al guardar en el admin se purga por tag
      "Vercel-CDN-Cache-Control": "public, max-age=300, stale-while-revalidate=86400",
      "Vercel-Cache-Tag": brandTag(brand.id),
    });
  } catch (err) {
    console.error("No se pudo mostrar la página", err);
    return html(
      notice("Página no disponible", "Esta página no está disponible en este momento. Probá de nuevo en unos minutos."),
      503,
      { "Cache-Control": "no-store", "Retry-After": "60" },
    );
  }
}
