import { THEMES } from "../look.js";
import { puentePapel } from "./puente-papel.js";

const { colors, look } = THEMES.find(({ name }) => name === "Galería");

// Punto de partida de una marca nueva: todo lo demás se carga desde el admin
const blank = {
  site: {
    name: "Tu marca",
    email: null,
    logo: null,
    nameImage: null,
    favicon: null,
    backgroundImage: null,
    colors,
    look,
  },
  links: [],
};

// Marcas con contenido inicial propio, que se eligen con la variable BRAND
const BRANDS = { "puente-papel": puentePapel };

const brand = process.env.BRAND;
if (brand && !Object.hasOwn(BRANDS, brand)) throw new Error(`BRAND desconocida: ${brand}`);

export const hasOwnContent = Boolean(brand);
export const initialContent = brand ? BRANDS[brand] : blank;
