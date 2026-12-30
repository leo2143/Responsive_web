import { error } from "./_lib/http.js";
import { readImage } from "./_lib/media.js";

// /media/<marca>/<archivo> llega acá por un rewrite de vercel.json
export async function GET(request) {
  const url = new URL(request.url);
  const [, , brandId, name] = url.pathname.split("/");
  try {
    const image = await readImage(url.searchParams.get("brand") ?? brandId, url.searchParams.get("file") ?? name ?? "");
    if (!image) return error(404, "Imagen no encontrada.");
    return new Response(image.bytes, {
      headers: {
        "Content-Type": image.type,
        // El nombre sale del contenido del archivo: se puede guardar para siempre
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
