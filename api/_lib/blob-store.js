// Archivos en Vercel Blob. Mismas funciones que file-store.js.
import { del, get, list, put } from "@vercel/blob";

export async function read(path) {
  const file = await get(path, { access: "private", useCache: false });
  return file && Buffer.from(await new Response(file.stream).arrayBuffer());
}

export const write = (path, data, contentType) =>
  put(path, data, { access: "private", contentType, allowOverwrite: true });

export async function entries(folder) {
  const all = [];
  let cursor;
  do {
    const page = await list({ prefix: `${folder}/`, cursor });
    all.push(...page.blobs.map(({ pathname, uploadedAt }) => ({ path: pathname, savedAt: uploadedAt.getTime() })));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return all;
}

export const remove = (paths) => (paths.length ? del(paths) : undefined);
