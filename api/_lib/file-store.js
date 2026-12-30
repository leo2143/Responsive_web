// Archivos en el disco, para desarrollo local. Mismas funciones que blob-store.js.
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const ROOT = process.env.LOCAL_FILES_DIR;

async function ifExists(promise, fallback) {
  try {
    return await promise;
  } catch (err) {
    if (err.code === "ENOENT") return fallback;
    throw err;
  }
}

export const read = (path) => ifExists(readFile(join(ROOT, path)), null);

export async function write(path, data) {
  await mkdir(dirname(join(ROOT, path)), { recursive: true });
  await writeFile(join(ROOT, path), data);
}

export async function entries(folder) {
  const names = await ifExists(readdir(join(ROOT, folder)), []);
  return Promise.all(
    names.map(async (name) => {
      const path = `${folder}/${name}`;
      return { path, savedAt: (await stat(join(ROOT, path))).mtimeMs };
    }),
  );
}

export const remove = (paths) => Promise.all(paths.map((path) => rm(join(ROOT, path), { force: true })));
