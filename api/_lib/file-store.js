// Almacenamiento para desarrollo local: guarda el contenido en un archivo
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const etag = (text) => createHash("sha256").update(text).digest("hex");

export async function readFileContent(path) {
  try {
    const text = await readFile(path, "utf8");
    return { content: JSON.parse(text), version: etag(text) };
  } catch (err) {
    if (err.code === "ENOENT") return null;
    throw err;
  }
}

// Devuelve null si el archivo cambió desde que se leyó
export async function writeFileContent(path, content, version) {
  const current = await readFileContent(path);
  if ((current?.version ?? null) !== version) return null;
  const text = JSON.stringify(content);
  await writeFile(path, text);
  return etag(text);
}
