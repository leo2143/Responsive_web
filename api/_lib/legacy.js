// Pasaje único: la página que se guardaba en Blob antes de tener varias marcas.
// Se puede borrar cuando ya esté importada.
import { slugify } from "../../slug.js";
import { createBrand, listBrands, saveContent } from "./brands.js";
import { ENVIRONMENT, files } from "./files.js";
import { upgradeContent } from "./validation.js";

async function readLegacy() {
  const file = await files.read(`content-${ENVIRONMENT}.json`);
  return file && upgradeContent(JSON.parse(file));
}

export const hasLegacy = async () => Boolean(await readLegacy());

export async function importLegacy(domain) {
  const content = await readLegacy();
  if (!content || (await listBrands()).length) return null;
  const { name } = content.site;
  const brand = await createBrand({ name, slug: slugify(name) || "mi-marca", domains: domain ? [domain] : [] });
  await saveContent(brand, content, 0);
  return brand;
}
