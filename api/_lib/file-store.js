// Archivos en el disco, para desarrollo local. Mismas funciones que blob-store.js.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { ConflictError } from "./errors.js";

const ROOT = process.env.LOCAL_CONTENT_DIR;

const etag = (text) => createHash("sha256").update(text).digest("hex");

async function ifExists(promise, fallback) {
  try {
    return await promise;
  } catch (err) {
    if (err.code === "ENOENT") return fallback;
    throw err;
  }
}

export async function read(path) {
  const file = join(ROOT, path);
  const text = await ifExists(readFile(file, "utf8"), null);
  if (text === null) return null;
  return { text, version: etag(text), savedAt: Math.floor((await stat(file)).mtimeMs) };
}

export async function write(path, text, version) {
  if (version !== undefined) {
    const current = await read(path);
    if ((current?.version ?? null) !== version) throw new ConflictError();
  }
  const file = join(ROOT, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
  return etag(text);
}

export const names = (folder) => ifExists(readdir(join(ROOT, folder)), []);

export const remove = (paths) => Promise.all(paths.map((path) => rm(join(ROOT, path), { force: true })));
