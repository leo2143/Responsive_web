import { api } from "/admin/api.js";
import { showBrands } from "/admin/brands.js";
import { contrast } from "/color.js";
import { findFont, FONT_WEIGHTS } from "/fonts.js";
import { LOOK, THEMES } from "/look.js";
import { faviconUrl, renderPage } from "/render-page.js";

const ICONS = [
  ["instagram-logo.svg", "Instagram"],
  ["whatsapp-svgrepo-com.svg", "WhatsApp"],
  ["bx-shopping-bag.svg", "Tienda"],
  ["facebook-svgrepo-com.svg", "Facebook"],
  ["tiktok.svg", "TikTok"],
  ["youtube.svg", "YouTube"],
  ["pinterest.svg", "Pinterest"],
  ["telegram.svg", "Telegram"],
  ["linkeding.svg", "LinkedIn"],
  ["blog-writing-svgrepo-com.svg", "Blog"],
  ["web.svg", "Sitio web"],
  ["email.svg", "Email"],
  ["ubicacion.svg", "Ubicación"],
  ["calendario.svg", "Calendario"],
  ["catalogo.svg", "Catálogo"],
].map(([file, name]) => ({ src: `/imagenes/${file}`, name }));

const ICON = { pixels: 96, maxChars: 60_000 };
const BRAND_IMAGE = { pixels: 800, maxChars: 300_000 };
const PHOTO = { pixels: 1920, maxChars: 1_200_000, opaque: true };
const FAVICON_SIZES = [180, 128, 96, 64]; // la mayor que entre
const FAVICON_MAX_CHARS = 60_000;

const $ = (id) => document.getElementById(id);

// En /admin se ven todas las marcas; en /admin/marcas/<link>, el editor de una
const slug = location.pathname.match(/^\/admin\/marcas\/([a-z0-9-]+)/)?.[1] ?? null;

let site = null;
let links = [];
let version = null;
let saved = null; // última versión guardada, para saber si hay cambios
let openId = null;

const snapshot = () => JSON.stringify({ site, links });
const isDirty = () => saved !== null && snapshot() !== saved;

function setContent(content) {
  ({ site, links } = structuredClone(content));
  saved = snapshot();
  document.title = `Admin de ${site.name}`;
  $("brand-name").textContent = site.name;
  openId = null;
}

/* Sesión */

function showLogin(message = "") {
  $("editor").hidden = true;
  $("brands").hidden = true;
  $("preview").hidden = true;
  $("bar").hidden = true;
  $("login").hidden = false;
  $("login-error").textContent = message;
  $("password").focus();
}

function showEditor() {
  $("login").hidden = true;
  $("editor").hidden = false;
  $("preview").hidden = false;
  render();
  renderSite();
}

async function load() {
  try {
    if (!slug) {
      await showBrands(showLogin);
      $("login").hidden = true;
      return;
    }
    const data = await api(`/api/admin/content?slug=${slug}`);
    setContent(data.content);
    version = data.version;
    showEditor();
  } catch (err) {
    if (err.status === 404) return location.replace("/admin");
    showLogin(err.status === 401 ? "" : err.message);
  }
}

$("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter ?? event.target.querySelector("button");
  button.disabled = true;
  $("login-error").textContent = "";
  try {
    await api("/api/admin/session", "POST", { password: $("password").value });
    $("password").value = "";
    // Si la sesión venció con cambios sin guardar, se conservan
    if (isDirty()) showEditor();
    else await load();
  } catch (err) {
    showLogin(err.message);
  } finally {
    button.disabled = false;
  }
});

for (const button of document.querySelectorAll(".logout")) {
  button.addEventListener("click", async () => {
    if (isDirty() && !confirm("Hay cambios sin guardar. ¿Salir igual?")) return;
    try {
      await api("/api/admin/session", "DELETE");
      saved = null;
      showLogin();
    } catch (err) {
      showStatus(err.message, true);
    }
  });
}

$("view-site").href = `/${slug}`;

$("show-password").addEventListener("click", ({ currentTarget }) => {
  const show = $("password").type === "password";
  $("password").type = show ? "text" : "password";
  currentTarget.textContent = show ? "Ocultar" : "Mostrar";
  currentTarget.setAttribute("aria-pressed", show);
});

/* Pestañas */

const tabs = [...document.querySelectorAll('[role="tab"]')];

function selectTab(selected) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute("aria-selected", active);
    tab.tabIndex = active ? 0 : -1;
    $(tab.getAttribute("aria-controls")).hidden = !active;
  }
  if (selected.id === "tab-history") loadHistory();
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", ({ key }) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (!step) return;
    const next = tabs[(index + step + tabs.length) % tabs.length];
    selectTab(next);
    next.focus();
  });
}

/* Lista */

function render() {
  $("list").replaceChildren(...links.map(renderLink));
  $("empty").hidden = links.length > 0;
  updateBar();
}

function renderLink(link, index) {
  const item = $("link-template").content.firstElementChild.cloneNode(true);
  const card = item.querySelector(".card");
  const fields = item.querySelector(".fields");
  item.dataset.id = link.id;

  const paintCard = () => {
    item.classList.toggle("is-hidden", !link.visible);
    const icon = item.querySelector(".card-icon");
    icon.src = link.img;
    icon.classList.toggle("is-bundled", link.img.startsWith("/imagenes/"));
    item.querySelector(".card-url").textContent = link.href.replace(/^https?:\/\/(www\.)?/, "") || "Sin URL";
    item.querySelector(".card-text").textContent = link.text || "Enlace nuevo";
  };
  const changed = () => {
    paintCard();
    updateBar();
  };

  const setOpen = (open) => {
    card.setAttribute("aria-expanded", open);
    fields.hidden = !open;
  };
  setOpen(link.id === openId);
  card.addEventListener("click", () => {
    openId = openId === link.id ? null : link.id;
    render();
    focusIn(link.id, ".card");
  });

  for (const button of item.querySelectorAll(".move")) {
    const step = Number(button.dataset.move);
    const target = index + step;
    button.disabled = target < 0 || target >= links.length;
    button.setAttribute("aria-label", `${step < 0 ? "Subir" : "Bajar"} ${link.text || "enlace"}`);
    button.addEventListener("click", () => {
      links.splice(target, 0, ...links.splice(index, 1));
      render();
      const same = `[data-move="${step}"]`;
      focusIn(link.id, [`${same}:not(:disabled)`, ".move:not(:disabled)"]);
      $("announcer").textContent = `${link.text || "Enlace"}: posición ${target + 1} de ${links.length}`;
    });
  }

  for (const input of fields.querySelectorAll("[data-field]")) {
    const field = input.dataset.field;
    if (input.type === "checkbox") {
      input.checked = link[field];
      input.addEventListener("change", () => {
        link[field] = input.checked;
        changed();
      });
      continue;
    }
    input.value = link[field];
    input.addEventListener("input", () => {
      link[field] = input.value;
      showFieldError(input, "");
      changed();
    });
    if (field === "href") {
      input.addEventListener("change", () => {
        input.value = link.href = normalizeUrl(input.value);
        changed();
      });
    }
  }

  setUpIcons(fields, link, changed);

  item.querySelector(".danger").addEventListener("click", () => {
    links.splice(index, 1);
    render();
    offerUndo(link, index);
  });

  paintCard();
  return item;
}

// Enfoca el primer selector que exista dentro del enlace
function focusIn(id, selectors) {
  const item = $("list").querySelector(`[data-id="${id}"]`);
  [selectors].flat().map((selector) => item?.querySelector(selector)).find(Boolean)?.focus();
}

let removed = null;

function offerUndo(link, index) {
  showStatus(`Eliminaste «${link.text || "Enlace nuevo"}».`);
  removed = { link, index };
  $("undo").hidden = false;
  $("undo").focus();
}

$("undo").addEventListener("click", () => {
  const { link, index } = removed;
  links.splice(index, 0, link);
  selectTab($("tab-links"));
  render();
  focusIn(link.id, ".card");
});

function normalizeUrl(value) {
  const url = value.trim();
  if (!url || /^(https?:|mailto:|tel:)/i.test(url)) return url;
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(url)) return `mailto:${url}`;
  return /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(url) ? url : `https://${url}`;
}

$("add").addEventListener("click", () => {
  const link = {
    id: `link-${crypto.randomUUID()}`,
    text: "",
    href: "",
    img: "/imagenes/web.svg",
    visible: true,
  };
  links.push(link);
  openId = link.id;
  render();
  focusIn(link.id, '[data-field="text"]');
});

/* Íconos */

function setUpIcons(fields, link, changed) {
  const container = fields.querySelector(".icons");
  const upload = fields.querySelector(".upload input");
  const uploadError = fields.querySelector(".upload-error");

  const paint = () => {
    const known = ICONS.some((icon) => icon.src === link.img);
    const options = known ? ICONS : [...ICONS, { src: link.img, name: "Ícono propio" }];
    container.replaceChildren(
      ...options.map(({ src, name }) => {
        const label = document.createElement("label");
        const radio = document.createElement("input");
        const image = document.createElement("img");
        label.title = name;
        radio.type = "radio";
        radio.name = `icon-${link.id}`;
        radio.checked = src === link.img;
        radio.addEventListener("change", () => {
          link.img = src;
          changed();
        });
        image.src = src;
        image.alt = name;
        image.classList.toggle("is-bundled", src.startsWith("/imagenes/"));
        label.append(radio, image);
        return label;
      }),
    );
  };

  upload.addEventListener("change", () =>
    handleUpload(upload, ICON, uploadError, (src) => {
      link.img = src;
      paint();
      changed();
    }),
  );

  paint();
}

/* Historial */

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

async function loadHistory() {
  if (!$("history").childElementCount) $("history-status").textContent = "Cargando…";
  try {
    const { versions } = await api(`/api/admin/history?slug=${slug}`);
    $("history").replaceChildren(...versions.map(renderVersion));
    $("history-status").textContent = versions.length ? "" : "Todavía no hay versiones anteriores. Aparecen desde el segundo guardado.";
  } catch (err) {
    $("history").replaceChildren();
    if (err.status === 401) showLogin(err.message);
    else $("history-status").textContent = err.message;
  }
}

function renderVersion({ version, savedAt }) {
  const item = document.createElement("li");
  const time = document.createElement("time");
  const button = document.createElement("button");
  const date = dateFormat.format(savedAt);
  time.dateTime = new Date(savedAt).toISOString();
  time.textContent = date;
  button.type = "button";
  button.className = "secondary";
  button.textContent = "Abrir";
  button.setAttribute("aria-label", `Abrir la versión del ${date}`);
  button.addEventListener("click", () => openVersion(version, item, button));
  item.append(time, button);
  return item;
}

// La carga como un cambio sin guardar: Descartar vuelve a lo publicado
async function openVersion(version, item, button) {
  if (isDirty() && !confirm("Hay cambios sin guardar. ¿Reemplazarlos por esta versión?")) return;
  button.disabled = true;
  try {
    const { content } = await api(`/api/admin/history?slug=${slug}&version=${version}`);
    ({ site, links } = content);
    openId = null;
    render();
    renderSite();
    for (const other of $("history").children) other.setAttribute("aria-current", other === item);
    showStatus(isDirty() ? "Versión abierta. Guardá para publicarla." : "Esa versión es igual a la publicada.");
  } catch (err) {
    if (err.status === 401) showLogin(err.message);
    else showStatus(err.message, true);
  } finally {
    button.disabled = false;
  }
}

/* Imágenes */

function toDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(blob);
  });
}

async function loadImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode().catch(() => {
    throw new Error("No se pudo abrir la imagen. Probá con JPG, PNG, WebP o SVG.");
  });
  return image;
}

function draw(image, pixels, type, quality) {
  // Un SVG sin medidas informa 0: se lo dibuja cuadrado
  const width = image.naturalWidth || pixels;
  const height = image.naturalHeight || pixels;
  const scale = Math.min(1, pixels / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(type, quality);
}

// PNG cuadrado, el formato que aceptan todos los navegadores. Si la imagen no
// es cuadrada se centra, sin deformarla ni recortarla.
async function drawFavicon(src) {
  const image = await loadImage(src);
  const width = image.naturalWidth || 1;
  const height = image.naturalHeight || 1;
  const canvas = document.createElement("canvas");
  let result;
  for (const size of FAVICON_SIZES) {
    const scale = size / Math.max(width, height);
    canvas.width = canvas.height = size;
    canvas
      .getContext("2d")
      .drawImage(image, (size - width * scale) / 2, (size - height * scale) / 2, width * scale, height * scale);
    result = canvas.toDataURL("image/png");
    if (result.length <= FAVICON_MAX_CHARS) break;
  }
  return result;
}

// Las imágenes viajan dentro del contenido. Se acepta cualquier tamaño: primero
// se baja la calidad y después las medidas, hasta que entra.
async function readImage(file, { pixels, maxChars, opaque = false }) {
  const original = await toDataUrl(file);
  const image = await loadImage(original);
  const size = Math.max(image.naturalWidth, image.naturalHeight);
  const isSvg = file.type === "image/svg+xml";
  const keeps = isSvg || (["image/png", "image/jpeg", "image/webp"].includes(file.type) && size <= pixels);
  if (keeps && original.length <= maxChars) return original;

  // Safari no genera WebP y devuelve PNG, que no comprime fotos: ahí se usa JPG
  const webp = draw(image, 1, "image/webp").startsWith("data:image/webp");
  const type = webp ? "image/webp" : opaque || file.type === "image/jpeg" ? "image/jpeg" : "image/png";
  for (let current = pixels; ; current = Math.round(current * 0.8)) {
    for (const quality of type === "image/png" ? [1] : [0.88, 0.75, 0.6]) {
      const result = draw(image, current, type, quality);
      if (result.length <= maxChars) return result;
    }
  }
}

// Avisa mientras procesa: una foto grande puede tardar un momento
async function handleUpload(input, limits, errorElement, onReady) {
  const [file] = input.files;
  input.value = "";
  if (!file) return;
  const label = input.closest(".upload");
  errorElement.textContent = "";
  label.classList.add("is-busy");
  input.disabled = true;
  try {
    await onReady(await readImage(file, limits));
  } catch (err) {
    errorElement.textContent = err.message;
  } finally {
    label.classList.remove("is-busy");
    input.disabled = false;
  }
}

/* Marca */

$("fonts").append(...[...FONT_WEIGHTS.keys()].sort().map((name) => new Option(name)));

const FONT_ERROR = "No encontramos esa fuente. Elegila de la lista o revisá el nombre.";
const typedFont = () => findFont($("font").value);

// La vista previa cambia apenas el nombre coincide; el error espera a salir del campo
$("font").addEventListener("input", () => {
  const font = typedFont();
  if (!font) return;
  site.look.font = font;
  showFieldError($("font"), "");
  updateBar();
});

$("font").addEventListener("change", () => {
  const font = typedFont();
  if (font) $("font").value = font;
  else showFieldError($("font"), FONT_ERROR);
});

const siteInputs = (attribute) => document.querySelectorAll(`.site [data-${attribute}]`);

for (const select of document.querySelectorAll("select[data-look]")) {
  const options = Object.entries(LOOK[select.dataset.look]);
  select.append(...options.map(([value, label]) => new Option(label, value)));
}

function renderSite() {
  for (const input of siteInputs("site")) {
    input.value = site[input.dataset.site] ?? "";
    showFieldError(input, "");
  }
  for (const input of siteInputs("color")) input.value = site.colors[input.dataset.color];
  for (const input of siteInputs("look")) {
    input.value = site.look[input.dataset.look];
  }
  for (const field of siteInputs("image")) {
    const src = site[field.dataset.image];
    field.querySelector("img").hidden = !src;
    field.querySelector(".danger").hidden = !src;
    field.querySelector(".error").textContent = "";
    if (src) field.querySelector("img").src = src;
  }
  $("font").value = site.look.font;
  showFieldError($("font"), "");
  checkContrast();
  showBorderControl();
  $("look").querySelector('[data-image="backgroundImage"]').hidden = site.look.background !== "image";
  $("second-background").hidden = site.look.background !== "gradient";
  showFavicon();
}

function checkContrast() {
  const { text, card, accent, hoverText } = site.colors;
  $("contrast").textContent = [
    contrast(text, card) < 4.5 && "El texto se lee poco sobre los enlaces.",
    contrast(hoverText, accent) < 4.5 && "Al pasar el mouse, el texto se lee poco.",
  ]
    .filter(Boolean)
    .join(" ");
}

function showBorderControl() {
  const hasBorder = ["filled", "outline"].includes(site.look.cardStyle);
  $("look").querySelector('[data-color="border"]').disabled = !hasBorder;
  $("no-border").hidden = hasBorder;
}

$("editor").addEventListener("input", ({ target }) => {
  const { site: field, color, look } = target.dataset;
  if (field) site[field] = target.value;
  else if (color) site.colors[color] = target.value;
  else if (look) site.look[look] = target.value;
  else return;
  if (field) showFieldError(target, "");
  if (color) checkContrast();
  if (look === "background" || look === "cardStyle") renderSite();
  updateBar();
});

const CARD_RADIUS = { rounded: "4px", pill: "99px", square: "0" };

// Cada tema se muestra con sus propios colores, fuente y forma de tarjeta
$("themes").append(
  ...THEMES.map(({ name, colors, look }) => {
    const button = document.createElement("button");
    const card = document.createElement("i");
    button.type = "button";
    button.dataset.theme = name;
    button.style.background =
      look.background === "gradient"
        ? `linear-gradient(175deg, ${colors.backgroundTop}, ${colors.backgroundBottom})`
        : colors.backgroundTop;
    button.style.color = contrast(colors.text, colors.backgroundTop) >= 4.5 ? colors.text : "#ffffff";
    button.style.fontFamily = `"${look.font}", sans-serif`;
    card.style.background = look.cardStyle === "outline" ? "none" : colors.card;
    card.style.borderColor = colors.border;
    card.style.borderRadius = CARD_RADIUS[look.cardShape];
    button.append(name, card, card.cloneNode());
    button.addEventListener("click", () => {
      site.colors = { ...colors };
      site.look = { ...look };
      renderSite();
      updateBar();
    });
    return button;
  }),
);

// Solo se descargan las letras de cada nombre
for (const { name, look } of THEMES) {
  const link = document.createElement("link");
  const family = `${look.font.replaceAll(" ", "+")}:wght@${FONT_WEIGHTS.get(look.font)}`;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(name)}&display=swap`;
  document.head.append(link);
}

function markTheme() {
  const same = (a, b) => Object.keys(a).every((key) => a[key] === b[key]);
  for (const { name, colors, look } of THEMES) {
    const active = same(colors, site.colors) && same(look, site.look);
    $("themes").querySelector(`[data-theme="${name}"]`).setAttribute("aria-pressed", active);
  }
}

for (const field of siteInputs("image")) {
  const key = field.dataset.image;
  const upload = field.querySelector("input");
  const setImage = (src, logoIcon) => {
    site[key] = src;
    if (key === "logo") site.logoIcon = logoIcon;
    renderSite();
    updateBar();
  };
  upload.addEventListener("change", () =>
    handleUpload(
      upload,
      key === "backgroundImage" ? PHOTO : BRAND_IMAGE,
      field.querySelector(".error"),
      async (src) => {
        if (key === "favicon") setImage(await drawFavicon(src));
        else setImage(src, key === "logo" ? await drawFavicon(src) : null);
      },
    ),
  );
  field.querySelector(".danger").addEventListener("click", () => {
    setImage(null, null);
    upload.focus();
  });
}

/* Vista previa */

let previewTimer;
function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(updatePreview, $("preview").childElementCount ? 250 : 0);
}

// Carga la versión nueva detrás y recién ahí reemplaza a la anterior, sin parpadeo
function updatePreview() {
  const [current] = $("preview").children;
  const next = document.createElement("iframe");
  next.title = "Vista previa del sitio";
  next.sandbox = "allow-same-origin"; // sin scripts; permite conservar el scroll
  next.className = "is-loading";
  next.addEventListener("load", () => {
    if (!next.isConnected) return;
    next.contentWindow.scrollTo(0, current?.contentWindow?.scrollY ?? 0);
    next.classList.remove("is-loading");
    while (next.previousElementSibling) next.previousElementSibling.remove();
  });
  next.srcdoc = renderPage({ site, links });
  $("preview").append(next);
}

// En el celular la vista previa tapa el editor; en pantallas grandes está siempre
function setPreviewOpen(open) {
  document.body.classList.toggle("preview-open", open);
  $("toggle-preview").setAttribute("aria-pressed", open);
  $("toggle-preview").textContent = open ? "Volver a editar" : "Vista previa";
}

$("toggle-preview").addEventListener("click", () => {
  setPreviewOpen(!document.body.classList.contains("preview-open"));
});

/* Guardado */

let statusTimer;
function showStatus(message, isError = false) {
  clearTimeout(statusTimer);
  $("bar").hidden = false;
  $("bar").classList.toggle("is-error", isError);
  $("status").textContent = message;
  $("save").hidden = $("discard").hidden = !isDirty();
  $("undo").hidden = true;
}

// Se ve en la muestra y en la pestaña real del admin
function showFavicon() {
  const src = faviconUrl(site);
  $("admin-icon").href = src;
  $("tab-name").textContent = site.name || "Tu marca";
  const image = document.querySelector('[data-image="favicon"] img');
  image.src = src;
  image.hidden = false;
}

function updateBar() {
  showFavicon();
  schedulePreview();
  markTheme();
  if (isDirty()) showStatus("Hay cambios sin guardar.");
  else $("bar").hidden = true;
}

function showFieldError(input, message) {
  const error = input.parentElement.querySelector("[data-error]");
  if (!error) return;
  error.id ||= `error-${crypto.randomUUID()}`;
  error.textContent = message;
  if (message) {
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", error.id);
  } else {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
}

// Busca el primer dato que falta, abre su sección y muestra el error en el campo
function findProblem() {
  if (!site.name.trim()) {
    return showProblem("tab-brand", () => $("panel-brand").querySelector('[data-site="name"]'), "Escribí el nombre de la marca.");
  }
  if (site.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(site.email.trim())) {
    return showProblem("tab-brand", () => $("panel-brand").querySelector('[data-site="email"]'), "Revisá el email: tiene que ser como nombre@dominio.com.");
  }
  if (!typedFont()) return showProblem("tab-look", () => $("font"), FONT_ERROR);
  for (const link of links) {
    const field = !link.text.trim() ? "text" : !URL.canParse(link.href) ? "href" : null;
    if (!field) continue;
    openId = link.id;
    render();
    return showProblem(
      "tab-links",
      () => $("list").querySelector(`[data-id="${link.id}"] [data-field="${field}"]`),
      field === "text" ? "Escribí el texto que va a ver la gente." : "Pegá la dirección completa, como https://ejemplo.com.",
    );
  }
  return false;
}

function showProblem(tab, findInput, message) {
  setPreviewOpen(false);
  selectTab($(tab));
  const input = findInput();
  showFieldError(input, message);
  input.focus();
  showStatus("Falta completar un dato.", true);
  return true;
}

$("save").addEventListener("click", async () => {
  if (findProblem()) return;

  $("save").disabled = true;
  $("editor").inert = true;
  $("status").textContent = "Guardando…";
  try {
    const data = await api(`/api/admin/content?slug=${slug}`, "PUT", { content: { site, links }, version });
    setContent(data.content);
    version = data.version;
    render();
    renderSite();
    if (!$("panel-history").hidden) loadHistory();
    if (!data.active) return showStatus("Cambios guardados. La página está en pausa: activala en Marcas para que se vea.");
    showStatus(data.published ? "Cambios guardados. Ya están en el sitio." : "Cambios guardados. Se van a ver en unos minutos.");
    statusTimer = setTimeout(updateBar, 5000);
  } catch (err) {
    if (err.status === 401) showLogin(`${err.message} Tus cambios siguen acá.`);
    else showStatus(err.message, true);
  } finally {
    $("save").disabled = false;
    $("editor").inert = false;
  }
});

$("discard").addEventListener("click", () => {
  if (!confirm("¿Descartar los cambios sin guardar?")) return;
  setContent(JSON.parse(saved));
  render();
  renderSite();
  for (const item of $("history").children) item.removeAttribute("aria-current");
});

addEventListener("beforeunload", (event) => {
  if (isDirty()) event.preventDefault();
});

load();
