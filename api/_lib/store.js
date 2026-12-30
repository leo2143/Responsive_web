import { defaultContent } from "../../default-content.js";
import { ConflictError } from "./errors.js";
import { upgradeContent } from "./validation.js";

// scripts/dev.js define LOCAL_CONTENT_DIR; en Vercel siempre se usa Blob
const files = process.env.LOCAL_CONTENT_DIR ? await import("./file-store.js") : await import("./blob-store.js");

// Cada entorno tiene sus archivos: un deploy de preview no toca el sitio real
const ENVIRONMENT = process.env.LOCAL_CONTENT_NAME ?? process.env.VERCEL_ENV ?? "development";
const CONTENT = `${process.env.LOCAL_CONTENT_DIR ? ".local-" : ""}content-${ENVIRONMENT}.json`;
const HISTORY = `${process.env.LOCAL_CONTENT_DIR ? ".local-" : ""}history-${ENVIRONMENT}`;

const HISTORY_SIZE = 10;
const HISTORY_FILE = /^(\d{13})\.json$/;

const parse = (file) => upgradeContent(JSON.parse(file.text));

// version: identifica lo que se leyó, o null si todavía no se guardó nada
export async function readContent() {
  const file = await files.read(CONTENT);
  return file ? { content: parse(file), version: file.version } : { content: defaultContent, version: null };
}

// Archiva lo publicado antes de reemplazarlo. Si no se puede archivar, no guarda.
export async function writeContent(content, version) {
  const current = await files.read(CONTENT);
  if ((current?.version ?? null) !== version) throw new ConflictError();
  if (current) await files.write(`${HISTORY}/${current.savedAt}.json`, current.text);
  const saved = await files.write(CONTENT, JSON.stringify(content), version);
  await dropOldVersions();
  return saved;
}

// Fechas de las versiones anteriores, de la más nueva a la más vieja
export async function listHistory() {
  const names = await files.names(HISTORY);
  return names
    .map((name) => Number(name.match(HISTORY_FILE)?.[1]))
    .filter(Boolean)
    .sort((a, b) => b - a);
}

export async function readHistory(savedAt) {
  const file = await files.read(`${HISTORY}/${savedAt}.json`);
  return file && parse(file);
}

// Ya se guardó: si la limpieza falla, sobran versiones pero no se pierde nada
async function dropOldVersions() {
  try {
    const old = (await listHistory()).slice(HISTORY_SIZE);
    if (old.length) await files.remove(old.map((savedAt) => `${HISTORY}/${savedAt}.json`));
  } catch (err) {
    console.error("No se pudieron borrar las versiones viejas", err);
  }
}
