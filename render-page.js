// Genera la página pública. Lo usan el servidor (api/page.js) y la vista
// previa del admin, así las dos muestran siempre lo mismo.
import { contrast, textOn } from "./color.js";
import { FONT_WEIGHTS } from "./fonts.js";

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);

const hasPhoto = ({ look, backgroundImage }) => look.background === "image" && Boolean(backgroundImage);

// El nombre va sobre el fondo, no sobre una tarjeta: si el color de texto
// no se lee ahí, se usa blanco o negro
function textOnBackground({ colors, look }) {
  const backgrounds = [colors.backgroundTop, ...(look.background === "gradient" ? [colors.backgroundBottom] : [])];
  const worst = (color) => Math.min(...backgrounds.map((background) => contrast(color, background)));
  if (worst(colors.text) >= 4.5) return colors.text;
  return worst("#ffffff") >= worst("#000000") ? "#ffffff" : "#000000";
}

function renderStyle(site) {
  const { colors, look, backgroundImage } = site;
  const variables = {
    "--background-top": colors.backgroundTop,
    "--background-bottom": colors.backgroundBottom,
    "--on-background": textOnBackground(site),
    "--card": colors.card,
    "--text": colors.text,
    "--accent": colors.accent,
    "--border": colors.border,
    "--hover-text": colors.hoverText,
    "--font": `"${look.font}"`,
    ...(hasPhoto(site) && { "--photo": `url("${backgroundImage}")` }),
  };
  return Object.entries(variables)
    .map(([name, value]) => `${name}: ${value};`)
    .join(" ");
}

function bodyClasses(site) {
  const { look } = site;
  const background = look.background === "image" && !hasPhoto(site) ? "solid" : look.background;
  return [
    `background-${background}`,
    look.pattern !== "none" && `pattern pattern-${look.pattern}`,
    `logo-shape-${look.logoShape}`,
    `card-shape-${look.cardShape}`,
    `card-style-${look.cardStyle}`,
    `card-layout-${look.cardLayout}`,
  ]
    .filter(Boolean)
    .join(" ");
}

function fontUrl(font) {
  return `https://fonts.googleapis.com/css2?family=${font.replaceAll(" ", "+")}:wght@${FONT_WEIGHTS.get(font)}&amp;display=swap`;
}

// Ícono de la pestaña: el elegido, si no el logo, y si no la inicial de la marca
export function faviconUrl({ favicon, logoIcon, name, colors }) {
  if (favicon ?? logoIcon) return favicon ?? logoIcon;
  const initial = escape([...name.trim()][0]?.toUpperCase() ?? "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${colors.accent}"/><text x="32" y="45" font-family="sans-serif" font-size="38" font-weight="700" text-anchor="middle" fill="${textOn(colors.accent)}">${initial}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function renderHeader({ name, bio, logo, nameImage }) {
  const title = nameImage ? `<img src="${escape(nameImage)}" alt="${escape(name)}" />` : escape(name);
  return `
    <header class="header">
      ${logo ? `<img class="logo" src="${escape(logo)}" alt="" />` : ""}
      <h1 class="name">${title}</h1>
      ${bio ? `<p class="bio">${escape(bio)}</p>` : ""}
    </header>`;
}

function renderIcon(src) {
  return src.startsWith("/imagenes/")
    ? `<span class="icon" style="--icon: url('${escape(src)}')"></span>`
    : `<img class="icon" src="${escape(src)}" alt="" />`;
}

function renderLink({ id, href, text, img }) {
  return `
        <li>
          <a class="link" id="${escape(id)}" href="${escape(href)}">${renderIcon(img)}<span>${escape(text)}</span></a>
        </li>`;
}

function renderFooter({ email }) {
  return `
    <footer class="footer">
      ${email ? `<a href="mailto:${escape(email)}">${escape(email)}</a>` : ""}
      <p class="credit">Hecho por <a href="https://www.linkedin.com/in/leonardo-orellana-998740222/">Leonardo Orellana</a></p>
    </footer>`;
}

export function renderPage({ site, links }) {
  const description = site.bio ?? `Todos los enlaces de ${site.name}`;
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escape(site.name)}</title>
    <meta name="description" content="${escape(description)}" />
    <meta name="theme-color" content="${site.colors.backgroundTop}" />
    <meta property="og:title" content="${escape(site.name)}" />
    <meta property="og:description" content="${escape(description)}" />
    <link rel="icon" href="${escape(faviconUrl(site))}" />${site.favicon ?? site.logoIcon ? `
    <link rel="apple-touch-icon" href="${escape(faviconUrl(site))}" />` : ""}
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="${fontUrl(site.look.font)}" />
    <link rel="stylesheet" href="/styles/page.css" />
    <style>:root { ${renderStyle(site)} }</style>
  </head>
  <body class="${bodyClasses(site)}">${renderHeader(site)}
    <main>
      <ul class="links">${links.filter((link) => link.visible).map(renderLink).join("")}
      </ul>
    </main>${renderFooter(site)}
  </body>
</html>
`;
}
