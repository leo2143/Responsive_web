import { isAuthenticated } from "../_lib/auth.js";
import { error, json } from "../_lib/http.js";
import { listHistory, readHistory } from "../_lib/store.js";

// Sin parámetros, las fechas de las versiones; con ?version=, su contenido
export async function GET(request) {
  if (!isAuthenticated(request)) return error(401, "Tu sesión venció. Volvé a entrar.");
  const version = new URL(request.url).searchParams.get("version");
  if (version !== null && !/^\d{13}$/.test(version)) return error(400, "Versión inválida.");
  try {
    if (version === null) return json({ versions: await listHistory() });
    const content = await readHistory(version);
    return content ? json({ content }) : error(404, "Esa versión ya no está. Recargá el historial.");
  } catch (err) {
    console.error("No se pudo leer el historial", err);
    return error(503, "No se pudo leer el historial. Probá de nuevo.");
  }
}
