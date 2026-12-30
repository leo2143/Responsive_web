// Copia de lo publicado, para que las páginas sigan online si falla la base
import { ENVIRONMENT, files } from "./files.js";

const root = `publicado-${ENVIRONMENT}`;
const paths = ({ slug, domains }) => [
  `${root}/enlace/${slug}.json`,
  ...domains.map((domain) => `${root}/dominio/${domain}.json`),
];

export const isPublished = ({ active, version }) => active && version > 0;

// previous: la marca antes del cambio, por si dejó un link o dominio
export async function updateSnapshot(brand, previous = brand) {
  const current = isPublished(brand) ? paths(brand) : [];
  const data = JSON.stringify({ id: String(brand._id), content: brand.content });
  await Promise.all(current.map((path) => files.write(path, data, "application/json")));
  await files.remove(paths(previous).filter((path) => !current.includes(path)));
}

export async function readSnapshot({ slug, domain }) {
  const file = await files.read(slug ? `${root}/enlace/${slug}.json` : `${root}/dominio/${domain}.json`);
  return file && JSON.parse(file);
}
