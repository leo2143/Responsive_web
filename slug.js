// El nombre de cada marca en su link. Lo usan el panel y el servidor.
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
const RESERVED = new Set(["admin", "api", "imagenes", "login", "marcas", "media", "styles", "www"]);

export const isValidSlug = (slug) => typeof slug === "string" && SLUG.test(slug) && !RESERVED.has(slug);

export function slugify(name) {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
}
