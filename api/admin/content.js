import { findBrand, saveContent } from "../_lib/brands.js";
import { brandTag, MISSING_TAG, purge } from "../_lib/cache.js";
import { adminHandler, error, json, missingBrand, readJson } from "../_lib/http.js";

export const GET = adminHandler(async (_request, params) => {
  const brand = await findBrand(params.get("slug"));
  if (!brand) return missingBrand();
  return json({ content: brand.content, version: brand.version, active: brand.active });
});

export const PUT = adminHandler(async (request, params) => {
  const body = await readJson(request);
  if (!body || !Number.isInteger(body.version)) return error(400, "Pedido inválido.");
  const brand = await findBrand(params.get("slug"));
  if (!brand) return missingBrand();
  const saved = await saveContent(brand, body.content, body.version);
  return json({ ...saved, active: brand.active, published: await purge(brandTag(brand._id), MISSING_TAG) });
});
