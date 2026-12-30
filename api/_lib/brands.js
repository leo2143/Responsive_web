import { defaultContent } from "../../default-content.js";
import { isValidSlug } from "../../slug.js";
import { database } from "./db.js";
import { ConflictError, ValidationError } from "./errors.js";
import { dropUnusedImages, storeImages } from "./media.js";
import { isPublished, readSnapshot, updateSnapshot } from "./snapshots.js";
import { upgradeContent, validateContent, validateName } from "./validation.js";

const HISTORY_SIZE = 10;
const MAX_DOMAINS = 5;
const DOMAIN = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;

export const isDomain = (value) => typeof value === "string" && DOMAIN.test(value);

const summary = ({ slug, domains, active, version, savedAt, content }) => ({
  slug,
  domains,
  active,
  published: isPublished({ active, version }),
  savedAt: savedAt?.getTime() ?? null,
  name: content.site.name,
});

function validSlug(slug) {
  if (!isValidSlug(slug)) {
    throw new ValidationError("El link lleva de 1 a 40 letras minúsculas, números o guiones, y no puede ser un nombre reservado.");
  }
  return slug;
}

function validDomains(input) {
  if (!Array.isArray(input) || input.length > MAX_DOMAINS) {
    throw new ValidationError(`Podés cargar hasta ${MAX_DOMAINS} dominios.`);
  }
  const domains = [...new Set(input.map((value) => String(value).trim().toLowerCase()).filter(Boolean))];
  const wrong = domains.find((domain) => !isDomain(domain));
  if (wrong) throw new ValidationError(`"${wrong}" no es un dominio. Va sin https:// ni barras, como mimarca.com.`);
  return domains;
}

// El índice único de la base es el que garantiza que nadie repita link o dominio
async function rejectDuplicates(operation) {
  try {
    return await operation;
  } catch (err) {
    if (err.code !== 11000) throw err;
    throw new ValidationError(err.keyPattern?.domains ? "Otra marca ya usa ese dominio." : "Otra marca ya usa ese link.");
  }
}

// Lo publicado ya cambió en la base: si esto falla, no se pierde el guardado
async function afterSaving(name, task) {
  try {
    await task();
  } catch (err) {
    console.error(`Falló después de guardar: ${name}`, err);
  }
}

export async function listBrands() {
  const { brands } = await database();
  const all = await brands
    .find({}, { projection: { slug: 1, domains: 1, active: 1, version: 1, savedAt: 1, "content.site.name": 1 } })
    .sort({ createdAt: 1 })
    .toArray();
  return all.map(summary);
}

export async function findBrand(slug) {
  if (!isValidSlug(slug)) return null;
  const { brands } = await database();
  const brand = await brands.findOne({ slug });
  return brand && { ...brand, content: upgradeContent(brand.content) };
}

// Lo que ve la gente: por link o por dominio, y solo si está publicado
export async function findPublished({ slug, domain }) {
  if (slug ? !isValidSlug(slug) : !isDomain(domain)) return null;
  try {
    const { brands } = await database();
    const brand = await brands.findOne(slug ? { slug } : { domains: domain });
    if (!brand || !isPublished(brand)) return null;
    return { id: String(brand._id), content: upgradeContent(brand.content) };
  } catch (err) {
    console.error("Falló la base, se usa la copia publicada", err);
    const copy = await readSnapshot({ slug, domain });
    if (!copy) throw err;
    return { id: copy.id, content: upgradeContent(copy.content) };
  }
}

export async function createBrand({ name, slug, domains = [] }) {
  const { brands } = await database();
  const brand = {
    slug: validSlug(slug),
    domains: validDomains(domains),
    active: true,
    version: 0,
    savedAt: null,
    createdAt: new Date(),
    content: { ...defaultContent, site: { ...defaultContent.site, name: validateName(name) } },
  };
  await rejectDuplicates(brands.insertOne(brand));
  return brand;
}

export async function updateBrand(slug, { slug: newSlug, domains, active }) {
  const { brands } = await database();
  const changes = {
    ...(newSlug !== undefined && { slug: validSlug(newSlug) }),
    ...(domains !== undefined && { domains: validDomains(domains) }),
    ...(typeof active === "boolean" && { active }),
  };
  if (!Object.keys(changes).length) throw new ValidationError("No hay nada para cambiar.");
  const previous = await rejectDuplicates(brands.findOneAndUpdate({ slug }, { $set: changes }));
  if (!previous) return null;
  const brand = { ...previous, ...changes };
  await afterSaving("copia publicada", () => updateSnapshot(brand, previous));
  return { id: String(brand._id), brand: summary(brand) };
}

export async function saveContent(brand, input, version) {
  const { brands, versions } = await database();
  const id = String(brand._id);
  const valid = validateContent(input, id);
  if (brand.version !== version) throw new ConflictError();
  const content = await storeImages(id, valid);

  // Primero se archiva lo publicado: si no se puede, no se guarda
  if (version > 0) {
    await versions.updateOne(
      { brandId: brand._id, version },
      { $setOnInsert: { savedAt: brand.savedAt, content: brand.content } },
      { upsert: true },
    );
  }
  const saved = await brands.findOneAndUpdate(
    { _id: brand._id, version },
    { $set: { content, savedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: "after" },
  );
  if (!saved) throw new ConflictError();

  await afterSaving("copia publicada", () => updateSnapshot(saved));
  await afterSaving("limpieza", async () => {
    await versions.deleteMany({ brandId: brand._id, version: { $lt: saved.version - HISTORY_SIZE } });
    const kept = await versions.find({ brandId: brand._id }, { projection: { content: 1 } }).toArray();
    await dropUnusedImages(id, [content, ...kept.map((item) => item.content)]);
  });
  return { content, version: saved.version };
}

export async function listHistory(brand) {
  const { versions } = await database();
  const all = await versions
    .find({ brandId: brand._id }, { projection: { version: 1, savedAt: 1 } })
    .sort({ version: -1 })
    .toArray();
  return all.map(({ version, savedAt }) => ({ version, savedAt: savedAt.getTime() }));
}

export async function readHistory(brand, version) {
  const { versions } = await database();
  const found = await versions.findOne({ brandId: brand._id, version });
  return found && upgradeContent(found.content);
}
