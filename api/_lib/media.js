// Imágenes de las marcas: se guardan como archivos y el contenido solo las enlaza
import { createHash } from "node:crypto";
import { files } from "./files.js";

const TYPES = { svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
const EXTENSIONS = Object.fromEntries(Object.entries(TYPES).map(([extension, type]) => [type, extension]));
const FILE = /^[0-9a-f]{32}\.(svg|png|jpg|webp)$/;
const BRAND_ID = /^[0-9a-f]{24}$/;
const SITE_IMAGES = ["logo", "nameImage", "favicon", "logoIcon", "backgroundImage"];
const ORPHAN_AGE = 60 * 60 * 1000;

const folder = (brandId) => `marcas/${brandId}`;

export function isMediaUrl(value, brandId) {
  const prefix = `/media/${brandId}/`;
  return typeof value === "string" && value.startsWith(prefix) && FILE.test(value.slice(prefix.length));
}

// Devuelve el contenido con cada imagen reemplazada por lo que responda replace
async function mapImages({ site, links }, replace) {
  const images = await Promise.all(SITE_IMAGES.map(async (key) => [key, site[key] && (await replace(site[key]))]));
  return {
    site: { ...site, ...Object.fromEntries(images) },
    links: await Promise.all(links.map(async (link) => ({ ...link, img: await replace(link.img) }))),
  };
}

export function storeImages(brandId, content) {
  return mapImages(content, async (value) => {
    const [, type, base64] = value.match(/^data:([^;]+);base64,(.*)$/s) ?? [];
    if (!type) return value;
    const bytes = Buffer.from(base64, "base64");
    const name = `${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}.${EXTENSIONS[type]}`;
    await files.write(`${folder(brandId)}/${name}`, bytes, type);
    return `/media/${brandId}/${name}`;
  });
}

export async function readImage(brandId, name) {
  if (!BRAND_ID.test(brandId) || !FILE.test(name)) return null;
  const bytes = await files.read(`${folder(brandId)}/${name}`);
  return bytes && { bytes, type: TYPES[name.split(".")[1]] };
}

// Borra las que ya no usa ninguna versión. Las recientes quedan: puede haber
// otro guardado en curso que todavía no las enlazó.
export async function dropUnusedImages(brandId, contents) {
  const used = new Set();
  for (const content of contents) {
    await mapImages(content, (value) => {
      used.add(value.split("/").at(-1));
      return value;
    });
  }
  const unused = (await files.entries(folder(brandId))).filter(
    ({ path, savedAt }) => !used.has(path.split("/").at(-1)) && savedAt < Date.now() - ORPHAN_AGE,
  );
  await files.remove(unused.map(({ path }) => path));
}
