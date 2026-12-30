import { dangerouslyDeleteByTag } from "@vercel/functions";
import { isAuthenticated } from "../_lib/auth.js";
import { ConflictError } from "../_lib/errors.js";
import { error, json, readJson } from "../_lib/http.js";
import { validateContent, ValidationError } from "../_lib/validation.js";
import { readContent, writeContent } from "../_lib/store.js";

const STORAGE_ERROR = "No se pudo acceder al almacenamiento. Revisá que el Blob esté conectado en Vercel.";

export async function GET(request) {
  if (!isAuthenticated(request)) return error(401, "Iniciá sesión.");
  try {
    return json(await readContent());
  } catch (err) {
    console.error("No se pudo leer el contenido", err);
    return error(503, STORAGE_ERROR);
  }
}

export async function PUT(request) {
  if (!isAuthenticated(request)) return error(401, "Tu sesión venció. Volvé a entrar.");
  const body = await readJson(request);
  if (!body) return error(400, "Pedido inválido.");

  let content, version;
  try {
    content = validateContent(body.content);
    version = await writeContent(content, body.version ?? null);
  } catch (err) {
    if (err instanceof ValidationError) return error(422, err.message);
    if (err instanceof ConflictError) {
      return error(409, "El contenido cambió desde otra pestaña o dispositivo. Recargá para ver la última versión.");
    }
    console.error("No se pudo guardar el contenido", err);
    return error(503, STORAGE_ERROR);
  }

  // Ya quedó guardado: si la purga falla, la caché vence sola en minutos
  let published = true;
  try {
    await dangerouslyDeleteByTag("page");
  } catch (err) {
    published = false;
    console.error("No se pudo purgar la caché", err);
  }
  return json({ content, version, published });
}
