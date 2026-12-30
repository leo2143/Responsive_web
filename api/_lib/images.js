import { createHash } from "node:crypto";

const IMAGES = ["logo", "nameImage", "backgroundImage", "favicon", "logoIcon"];

export const imageVersion = (dataUrl) => createHash("sha256").update(dataUrl).digest("hex").slice(0, 16);

// Las imágenes subidas se guardan junto al contenido; en la página se enlazan
// a /api/image para que el HTML quede liviano y el navegador las guarde.
export function withImageUrls({ site, links }) {
  const urls = Object.fromEntries(
    IMAGES.filter((name) => site[name]?.startsWith("data:")).map((name) => [
      name,
      `/api/image?name=${name}&v=${imageVersion(site[name])}`,
    ]),
  );
  return { site: { ...site, ...urls }, links };
}

export function findImage(site, name, version) {
  const value = IMAGES.includes(name) ? site[name] : null;
  if (!value?.startsWith("data:") || imageVersion(value) !== version) return null;
  const [, type, base64] = value.match(/^data:([^;]+);base64,(.*)$/);
  return { type, bytes: Buffer.from(base64, "base64") };
}
