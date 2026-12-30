import { get, put, BlobError, BlobPreconditionFailedError } from "@vercel/blob";
import { defaultContent } from "../../default-content.js";
import { readFileContent, writeFileContent } from "./file-store.js";
import { upgradeContent } from "./validation.js";

export class ConflictError extends Error {}

// Los deploys de preview usan otro archivo para no tocar el sitio real
const PATHNAME = `content-${process.env.VERCEL_ENV ?? "development"}.json`;

// Solo lo define scripts/dev.js: en Vercel siempre se usa Blob
const LOCAL_FILE = process.env.LOCAL_CONTENT_FILE;

// version: etag del archivo guardado, o null si todavía no existe
export async function readContent() {
  const { content, version } = await readStored();
  return { content: upgradeContent(content), version };
}

async function readStored() {
  if (LOCAL_FILE) return (await readFileContent(LOCAL_FILE)) ?? { content: defaultContent, version: null };
  const file = await get(PATHNAME, { access: "private", useCache: false });
  if (!file) return { content: defaultContent, version: null };
  return { content: await new Response(file.stream).json(), version: file.blob.etag };
}

export async function writeContent(content, version) {
  if (LOCAL_FILE) {
    const saved = await writeFileContent(LOCAL_FILE, content, version);
    if (!saved) throw new ConflictError();
    return saved;
  }
  // Sin versión previa no se permite pisar: otro guardado pudo crear el archivo
  const guard = version ? { allowOverwrite: true, ifMatch: version } : { allowOverwrite: false };
  try {
    const blob = await put(PATHNAME, JSON.stringify(content), {
      access: "private",
      contentType: "application/json",
      ...guard,
    });
    return blob.etag;
  } catch (err) {
    const alreadyExists = !version && err instanceof BlobError && /already exists/i.test(err.message);
    if (err instanceof BlobPreconditionFailedError || alreadyExists) throw new ConflictError();
    throw err;
  }
}
