import { createBrand, findBrand, isDomain, listBrands, updateBrand } from "../_lib/brands.js";
import { brandTag, MISSING_TAG, purge } from "../_lib/cache.js";
import { adminHandler, error, json, missingBrand, readJson, requestHost } from "../_lib/http.js";
import { hasLegacy, importLegacy } from "../_lib/legacy.js";

export const GET = adminHandler(async () => {
  const brands = await listBrands();
  return json({ brands, canImport: !brands.length && (await hasLegacy()) });
});

export const POST = adminHandler(async (request) => {
  const body = await readJson(request);
  if (!body) return error(400, "Pedido inválido.");
  if (body.import) {
    const host = requestHost(request);
    const brand = await importLegacy(isDomain(host) ? host : null);
    if (!brand) return error(409, "No hay una página anterior para importar.");
    await purge(MISSING_TAG);
    return json({ slug: brand.slug }, { status: 201 });
  }
  const { slug } = await createBrand({ name: body.name, slug: body.slug });
  return json({ slug }, { status: 201 });
});

export const PATCH = adminHandler(async (request, params) => {
  const body = await readJson(request);
  if (!body) return error(400, "Pedido inválido.");
  const brand = await findBrand(params.get("slug"));
  const updated = brand && (await updateBrand(brand.slug, body));
  if (!updated) return missingBrand();
  await purge(brandTag(updated.id), MISSING_TAG);
  return json({ brand: updated.brand });
});
