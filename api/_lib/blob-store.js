// Archivos en Vercel Blob. Mismas funciones que file-store.js.
import { del, get, list, put, BlobError, BlobPreconditionFailedError } from "@vercel/blob";
import { ConflictError } from "./errors.js";

export async function read(path) {
  const file = await get(path, { access: "private", useCache: false });
  if (!file) return null;
  return {
    text: await new Response(file.stream).text(),
    version: file.blob.etag,
    savedAt: file.blob.uploadedAt.getTime(),
  };
}

// version: la que se espera reemplazar; null si el archivo no debería existir;
// sin definir, escribe sin comprobar
export async function write(path, text, version) {
  const guard = version ? { allowOverwrite: true, ifMatch: version } : { allowOverwrite: version === undefined };
  try {
    const blob = await put(path, text, { access: "private", contentType: "application/json", ...guard });
    return blob.etag;
  } catch (err) {
    const alreadyExists = version === null && err instanceof BlobError && /already exists/i.test(err.message);
    if (err instanceof BlobPreconditionFailedError || alreadyExists) throw new ConflictError();
    throw err;
  }
}

export async function names(folder) {
  const { blobs } = await list({ prefix: `${folder}/` });
  return blobs.map(({ pathname }) => pathname.slice(folder.length + 1));
}

export const remove = (paths) => del(paths);
