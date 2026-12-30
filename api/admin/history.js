import { findBrand, listHistory, readHistory } from "../_lib/brands.js";
import { adminHandler, error, json, missingBrand } from "../_lib/http.js";

// Sin version, las fechas de las versiones; con version, su contenido
export const GET = adminHandler(async (_request, params) => {
  const brand = await findBrand(params.get("slug"));
  if (!brand) return missingBrand();
  const version = params.get("version");
  if (version === null) return json({ versions: await listHistory(brand) });
  if (!/^\d{1,9}$/.test(version)) return error(400, "Versión inválida.");
  const content = await readHistory(brand, Number(version));
  return content ? json({ content }) : error(404, "Esa versión ya no está. Recargá el historial.");
});
