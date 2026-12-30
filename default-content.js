import { THEMES } from "./look.js";

// Punto de partida de una marca nueva: todo lo demás se carga desde el admin
export const defaultContent = {
  site: {
    name: "Tu marca",
    bio: null,
    email: null,
    logo: null,
    nameImage: null,
    favicon: null, // elegido en el admin
    logoIcon: null, // versión chica del logo, para cuando no hay favicon
    backgroundImage: null,
    colors: THEMES[0].colors,
    look: THEMES[0].look,
  },
  links: [],
};
