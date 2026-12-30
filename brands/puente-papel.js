import { BASE_LOOK, SUNSET_COLORS } from "../look.js";

export const puentePapel = {
  site: {
    name: "Puente Papel",
    email: "puentepapel@gmail.com",
    logo: "/imagenes/logo.svg",
    nameImage: "/imagenes/puente-papel.png",
    favicon: "/favicon/favicon-32x32.png",
    backgroundImage: null,
    colors: SUNSET_COLORS,
    look: BASE_LOOK,
  },
  links: [
    {
      id: "instagram",
      href: "https://www.instagram.com/puentepapel?igsh=bHlzNTc2aWV0Y2t0",
      text: "Instagram",
      img: "/imagenes/instagram-logo.svg",
      visible: true,
    },
    {
      id: "whatsapp",
      href: "https://wa.me/5491124636219?s=t",
      text: "Comunicate con nosotros",
      img: "/imagenes/whatsapp-svgrepo-com.svg",
      visible: true,
    },
    {
      id: "shop",
      href: "https://puentepapel.empretienda.com.ar/",
      text: "Tienda",
      img: "/imagenes/bx-shopping-bag.svg",
      visible: true,
    },
  ],
};
