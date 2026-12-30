import { dangerouslyDeleteByTag } from "@vercel/functions";

export const brandTag = (id) => `marca-${id}`;
export const MISSING_TAG = "sin-marca";

// Responde si se pudo purgar. Si no, la caché vence sola en minutos.
export async function purge(...tags) {
  try {
    await dangerouslyDeleteByTag(tags);
    return true;
  } catch (err) {
    console.error("No se pudo purgar la caché", err);
    return false;
  }
}
