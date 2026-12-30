import { defaultContent } from "../../default-content.js";
import { textOn } from "../../color.js";
import { FONT_WEIGHTS } from "../../fonts.js";
import { LOOK } from "../../look.js";
import { ValidationError } from "./errors.js";
import { isMediaUrl } from "./media.js";

const MAX_LINKS = 30;
const MAX_TEXT = 40;
const MAX_BIO = 140;
const MAX_ICON_CHARS = 60_000;
const MAX_IMAGE_CHARS = 300_000;
const MAX_PHOTO_CHARS = 1_200_000;

const ID = /^[a-z0-9-]{1,60}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COLORS = ["backgroundTop", "backgroundBottom", "card", "text", "border", "accent", "hoverText"];
const IMAGE_PATH = /^\/imagenes\/[\w-]+\.svg$/;
const IMAGE_DATA = /^data:image\/(svg\+xml|png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
const PROTOCOLS = new Set(["https:", "http:", "mailto:", "tel:"]);


function text(value, max, message) {
  const clean = typeof value === "string" ? value.trim() : "";
  if (!clean || clean.length > max) throw new ValidationError(message);
  return clean;
}

function url(value, label) {
  const clean = text(value, 2000, `${label}: falta la URL.`);
  const parsed = URL.canParse(clean) ? new URL(clean) : null;
  if (!parsed || !PROTOCOLS.has(parsed.protocol)) {
    throw new ValidationError(`${label}: la URL no es válida.`);
  }
  return clean;
}

// Una imagen nueva (data:), una ya guardada de esta misma marca o un ícono incluido
function image(value, max, message, brandId) {
  const valid =
    typeof value === "string" &&
    value.length <= max &&
    (IMAGE_PATH.test(value) || IMAGE_DATA.test(value) || isMediaUrl(value, brandId));
  if (!valid) throw new ValidationError(message);
  return value;
}

const optional = (value, validate) => (value ? validate(value) : null);

function validateLook(input) {
  const look = Object.fromEntries(
    Object.entries(LOOK).map(([key, options]) => {
      const value = input?.[key];
      if (typeof value !== "string" || !Object.hasOwn(options, value)) {
        throw new ValidationError("Hay una opción de apariencia inválida.");
      }
      return [key, value];
    }),
  );
  const { font } = input;
  if (!FONT_WEIGHTS.has(font)) {
    throw new ValidationError("Esa tipografía no está en Google Fonts.");
  }
  return { ...look, font };
}

export const validateName = (value) => text(value, MAX_TEXT, `El nombre de la marca va de 1 a ${MAX_TEXT} caracteres.`);

function validateSite(input, brandId) {
  const site = input ?? {};
  return {
    name: validateName(site.name),
    bio: optional(site.bio, (value) => text(value, MAX_BIO, `La descripción va hasta ${MAX_BIO} caracteres.`)),
    email: optional(site.email, (value) => {
      const email = text(value, 200, "El email de contacto no es válido.");
      if (!EMAIL.test(email)) throw new ValidationError("El email de contacto no es válido.");
      return email;
    }),
    logo: optional(site.logo, (value) => image(value, MAX_IMAGE_CHARS, "El logo no es válido.", brandId)),
    nameImage: optional(site.nameImage, (value) =>
      image(value, MAX_IMAGE_CHARS, "La imagen del nombre no es válida.", brandId),
    ),
    logoIcon: optional(site.logoIcon, (value) => image(value, MAX_ICON_CHARS, "El ícono del logo no es válido.", brandId)),
    favicon: optional(site.favicon, (value) => image(value, MAX_ICON_CHARS, "El ícono de la pestaña no es válido.", brandId)),
    backgroundImage: optional(site.backgroundImage, (value) =>
      image(value, MAX_PHOTO_CHARS, "La foto de fondo no es válida.", brandId),
    ),
    look: validateLook(site.look),
    colors: Object.fromEntries(
      COLORS.map((key) => {
        const color = site.colors?.[key];
        if (!COLOR.test(color)) throw new ValidationError("Hay un color inválido.");
        return [key, color.toLowerCase()];
      }),
    ),
  };
}

function validateLinks(input, brandId) {
  if (!Array.isArray(input)) throw new ValidationError("Formato de enlaces inválido.");
  if (input.length > MAX_LINKS) {
    throw new ValidationError(`Podés tener hasta ${MAX_LINKS} enlaces.`);
  }
  const ids = new Set();
  return input.map((item, index) => {
    const link = item ?? {};
    const label = `Enlace ${index + 1}`;
    if (typeof link.id !== "string" || !ID.test(link.id) || ids.has(link.id)) {
      throw new ValidationError(`${label}: identificador inválido o repetido.`);
    }
    ids.add(link.id);
    return {
      id: link.id,
      text: text(link.text, MAX_TEXT, `${label}: el texto va de 1 a ${MAX_TEXT} caracteres.`),
      href: url(link.href, label),
      img: image(link.img, MAX_ICON_CHARS, `${label}: elegí un ícono válido.`, brandId),
      visible: link.visible !== false,
    };
  });
}

// Devuelve una copia limpia, solo con los campos conocidos
export function validateContent(input, brandId) {
  return { site: validateSite(input?.site, brandId), links: validateLinks(input?.links, brandId) };
}

const isUploaded = (value) => typeof value === "string" && /^(data:|\/media\/)/.test(value);

// Completa contenido guardado por versiones anteriores: lo que falta o ya no
// existe toma el valor inicial
export function upgradeContent({ site, links }) {
  const base = defaultContent.site;
  const look = { ...base.look };
  for (const [key, options] of Object.entries(LOOK)) {
    if (Object.hasOwn(options, site.look?.[key] ?? "")) look[key] = site.look[key];
  }
  if (FONT_WEIGHTS.has(site.look?.font)) look.font = site.look.font;
  const images = Object.fromEntries(
    ["logo", "nameImage", "favicon", "logoIcon", "backgroundImage"].map((key) => [key, isUploaded(site[key]) ? site[key] : null]),
  );
  // Antes el color destacado definía también el borde y el texto del hover
  const { accent } = site.colors;
  const colors = { border: accent, hoverText: textOn(accent), ...site.colors };
  return { site: { ...base, ...site, ...images, colors, look }, links };
}
