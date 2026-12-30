// Genera la página pública. Lo usan el servidor (api/page.js) y la vista
// previa del admin, así las dos muestran siempre lo mismo.

import { isLight, textOn } from "./color.js";
import { FONT_WEIGHTS } from "./fonts.js";

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);

// Desde este largo el texto no entra en la columna derecha de la tarjeta
const LONG_TEXT = 23;

const hasPhoto = ({ look, backgroundImage }) => look.background === "image" && Boolean(backgroundImage);

// Cada opción de apariencia es una clase de personalizacion.css
function bodyClasses(site) {
  const { look, colors } = site;
  return [
    isLight(colors.text) && "texto-claro",
    textOn(colors.accent) === "#000000" && "acento-claro",
    look.background === "solid" && "fondo-liso",
    hasPhoto(site) && "fondo-foto",
    look.pattern !== "none" && `trama trama-${look.pattern}`,
    `logo-${look.logoShape}`,
    !look.logoGlow && "sin-brillo",
    `tarjeta-${look.cardShape}`,
    `tarjeta-${look.cardStyle}`,
    look.font !== "original" && "fuente-propia",
  ]
    .filter(Boolean)
    .join(" ");
}

// La fuente elegida va en un pedido aparte: si falla, no arrastra a las demás
function renderFont(font) {
  if (font === "original") return "";
  const family = `${font.replaceAll(" ", "+")}:wght@${FONT_WEIGHTS.get(font)}`;
  return `<link href="https://fonts.googleapis.com/css2?family=${family}&amp;display=swap" rel="stylesheet" />`;
}

function renderStyle({ colors, logo, backgroundImage, look }) {
  const variables = {
    "--fondoArriba": colors.backgroundTop,
    "--fondoAbajo": colors.backgroundBottom,
    "--darkCyan": colors.card,
    "--paleDogwood": colors.accent,
    "--lavander": colors.text,
    "--sobreAcento": textOn(colors.accent),
    ...(logo && { "--logo": `url("${logo}")` }),
    ...(hasPhoto({ look, backgroundImage }) && { "--foto": `url("${backgroundImage}")` }),
    ...(look.font !== "original" && { "--fuente": `"${look.font}"` }),
  };
  return Object.entries(variables)
    .map(([name, value]) => `${name}: ${value};`)
    .join(" ");
}

function renderHeader({ name, logo, nameImage }) {
  // logo.svg tiene su propio encuadre en el CSS; los subidos llenan el círculo
  const logoClass = logo === "/imagenes/logo.svg" ? "imagen-container" : "imagen-container logo-propio";
  return `
    <header class="header-container">
      ${logo ? `<div class="${logoClass}"></div>` : ""}
      <h1${nameImage ? "" : ' class="nombre"'}>${escape(name)}</h1>
      ${nameImage ? `<div class="subtitulo-container"><img src="${escape(nameImage)}" alt="${escape(name)}" /></div>` : ""}
    </header>`;
}

function renderLink({ id, href, text, img }) {
  return `
      <a href="${escape(href)}" class="links-container">
        <div id="${escape(id)}" class="container-social-media${text.length > LONG_TEXT ? " texto-largo" : ""}">
          <div class="logo-container"><img class="icon" src="${escape(img)}" alt="" /></div>
          <div class="container-texto">${escape(text)}</div>
        </div>
      </a>`;
}

function renderFooter({ name, email }) {
  const contact = email
    ? `
      <div class="footer-puentePapel">
        <div>
          <h2>Contacto ${escape(name)}</h2>
        </div>
        <div>
          <p><a href="mailto:${escape(email)}">${escape(email)}</a></p>
        </div>
      </div>`
    : "";
  return `
    <footer>
      <div class="footer-dev">
        <div>
          <h2>Contacto Desarrollador</h2>
        </div>
        <div class="footer-dev-icons">
          <a href="https://www.instagram.com/leo.orellana_/">
            <img src="/imagenes/instagram-logo.svg" alt="Instagram de Leonardo Orellana" />
          </a>
          <a href="https://www.linkedin.com/in/leonardo-orellana-998740222/">
            <img src="/imagenes/linkeding.svg" alt="LinkedIn de Leonardo Orellana" />
          </a>
        </div>
      </div>
      <div class="footer-copyright">
        <p>copyright© 2024 Orellana leonardo</p>
      </div>${contact}
    </footer>`;
}

export function renderPage({ site, links }) {
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escape(site.name)}</title>
    <meta name="description" content="Todos los enlaces de ${escape(site.name)}" />
    <meta name="theme-color" content="${site.colors.backgroundTop}" />
    <meta property="og:title" content="${escape(site.name)}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Shantell+Sans:wght@300..800&display=swap"
      rel="stylesheet"
    />
    ${renderFont(site.look.font)}
    <link rel="stylesheet" href="/css files/styles.css" />
    <link rel="stylesheet" href="/css files/animaciones.css" />
    <link rel="stylesheet" href="/css files/pcRendering.css" media="screen and (min-width: 750px)" />
    <link rel="stylesheet" href="/css files/personalizacion.css" />
    ${site.favicon ? `<link rel="icon" href="${escape(site.favicon)}" />
    <link rel="apple-touch-icon" href="${escape(site.favicon === "/favicon/favicon-32x32.png" ? "/favicon/apple-touch-icon.png" : site.favicon)}" />` : ""}
    <style>:root { ${renderStyle(site)} }</style>
  </head>
  <body class="${bodyClasses(site)}">${renderHeader(site)}
    <main class="main-container">${links.filter((link) => link.visible).map(renderLink).join("")}
    </main>${renderFooter(site)}
  </body>
</html>
`;
}
