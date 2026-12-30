import { isAuthenticated } from "./auth.js";
import { ConflictError, ValidationError } from "./errors.js";

export function json(body, { status = 200, headers = {} } = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export const error = (status, message) => json({ error: message }, { status });

// Exigir JSON obliga al navegador a hacer preflight en pedidos de otros sitios
export async function readJson(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export const requestHost = (request) =>
  (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(":")[0].toLowerCase();

// Envuelve las funciones del admin: exige sesión y traduce los errores
export function adminHandler(handler) {
  return async (request) => {
    if (!isAuthenticated(request)) return error(401, "Tu sesión venció. Volvé a entrar.");
    try {
      return await handler(request, new URL(request.url).searchParams);
    } catch (err) {
      if (err instanceof ValidationError) return error(422, err.message);
      if (err instanceof ConflictError) {
        return error(409, "El contenido cambió desde otra pestaña o dispositivo. Recargá para ver la última versión.");
      }
      console.error("Falló el admin", err);
      return error(503, "No se pudo acceder a los datos. Probá de nuevo; si sigue, revisá MONGODB_URI y el Blob en Vercel.");
    }
  };
}

export const missingBrand = () => error(404, "Esa marca no existe.");
