import { error } from "./_lib/http.js";
import { findImage } from "./_lib/images.js";
import { readContent } from "./_lib/store.js";

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  try {
    const { content } = await readContent();
    const image = findImage(content.site, params.get("name"), params.get("v"));
    if (!image) return error(404, "Imagen no encontrada.");
    return new Response(image.bytes, {
      headers: {
        "Content-Type": image.type,
        // La versión va en la URL: cada imagen se puede guardar para siempre
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        // Un SVG abierto directamente no puede ejecutar scripts
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("No se pudo leer la imagen", err);
    return error(503, "Imagen no disponible.");
  }
}
