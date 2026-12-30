import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { isAuthenticated, passwordMatches, sessionCookie } from "../api/_lib/auth.js";
import { findImage, withImageUrls } from "../api/_lib/images.js";
import { upgradeContent, validateContent, ValidationError } from "../api/_lib/validation.js";
import { GET, PUT } from "../api/admin/content.js";
import { POST } from "../api/admin/session.js";
import { defaultContent } from "../default-content.js";
import { findFont } from "../fonts.js";
import { contrast } from "../color.js";
import { THEMES } from "../look.js";
import { faviconUrl, renderPage } from "../render-page.js";

const PASSWORD = "una-clave-de-prueba";
const { site } = defaultContent;
const links = [
  ["instagram", "https://www.instagram.com/marca", "Instagram", "/imagenes/instagram-logo.svg"],
  ["whatsapp", "https://wa.me/5491100000000", "WhatsApp", "/imagenes/whatsapp-svgrepo-com.svg"],
  ["shop", "https://marca.test/", "Tienda", "/imagenes/bx-shopping-bag.svg"],
].map(([id, href, text, img]) => ({ id, text, href, img, visible: true }));
const validateLinks = (value) => validateContent({ site, links: value });
const withCookie = (cookie) => new Request("https://x.test", { headers: { cookie: cookie.split(";")[0] } });

beforeEach(() => {
  process.env.ADMIN_PASSWORD = PASSWORD;
});

test("the initial content passes validation unchanged", () => {
  for (const content of [defaultContent, { site, links }]) assert.deepEqual(validateContent(content), content);
});

test("rejects unsafe or malformed links", () => {
  const [link] = links;
  const bad = [
    { href: "javascript:alert(1)" },
    { href: "data:text/html,hola" },
    { href: "marca" },
    { text: " " },
    { text: "a".repeat(41) },
    { img: "https://evil.test/a.svg" },
    { img: "/imagenes/../main.js" },
    { img: "data:text/html;base64,AAAA" },
    { id: "a b" },
  ];
  for (const change of bad) {
    assert.throws(() => validateLinks([{ ...link, ...change }]), ValidationError, JSON.stringify(change));
  }
  assert.throws(() => validateLinks([link, link]), ValidationError);
  assert.throws(() => validateLinks([null]), ValidationError);
  assert.throws(() => validateLinks({}), ValidationError);
});

test("a session is valid until it expires, is altered or the password changes", () => {
  const cookie = sessionCookie();
  assert.equal(isAuthenticated(withCookie(cookie)), true);
  assert.equal(isAuthenticated(withCookie(cookie), Date.now() + 8 * 86_400_000), false);
  assert.equal(isAuthenticated(withCookie(cookie.replace("=1", "=9"))), false);
  assert.equal(isAuthenticated(new Request("https://x.test")), false);
  process.env.ADMIN_PASSWORD = "otra-clave-distinta";
  assert.equal(isAuthenticated(withCookie(cookie)), false);
});

test("a missing or short password locks the admin", async () => {
  for (const value of ["", "corta"]) {
    process.env.ADMIN_PASSWORD = value;
    assert.equal(passwordMatches(value), false);
    assert.equal((await POST(new Request("https://x.test", { method: "POST" }))).status, 503);
  }
});

test("the admin API rejects requests without a session", async () => {
  assert.equal((await GET(new Request("https://x.test"))).status, 401);
  assert.equal((await PUT(new Request("https://x.test", { method: "PUT" }))).status, 401);
});

test("login only accepts the right password", async () => {
  const login = (password) =>
    POST(
      new Request("https://x.test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      }),
    );
  assert.equal((await login("incorrecta-123")).status, 401);
  const ok = await login(PASSWORD);
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Strict/);
});

test("rejects malformed brand settings", () => {
  const bad = [
    { name: "" },
    { email: "sin-arroba" },
    { logo: "https://evil.test/a.png" },
    { colors: { ...site.colors, card: "red;}body{display:none" } },
    { look: { ...site.look, font: "Comic Sans" } },
    { look: { ...site.look, pattern: "constructor" } },
    { backgroundImage: "data:text/html;base64,AAAA" },
  ];
  for (const change of bad) {
    assert.throws(() => validateContent({ site: { ...site, ...change }, links }), ValidationError, JSON.stringify(change));
  }
});

test("the page escapes text and leaves out hidden links", () => {
  const [first, second, third] = links;
  const html = renderPage({
    site: { ...site, name: "<script>x</script>", nameImage: null },
    links: [{ ...first, text: '"><img onerror=x>' }, { ...second, visible: false }, third],
  });
  assert.doesNotMatch(html, /<script>|<img onerror/);
  assert.doesNotMatch(html, /id="whatsapp"/);
  assert.match(html, /id="shop"/);
});

test("every theme is valid and readable", () => {
  for (const { name, colors, look } of THEMES) {
    validateContent({ site: { ...site, colors, look }, links });
    assert.ok(contrast(colors.text, colors.card) >= 4.5, name);
    assert.ok(contrast(colors.hoverText, colors.accent) >= 4.5, name);
  }
});

test("uploaded images are linked by version instead of inlined", () => {
  const logo = "data:image/png;base64,aG9sYQ==";
  const page = withImageUrls({ site: { ...site, logo }, links });
  const params = new URL(page.site.logo, "https://x.test").searchParams;
  const image = findImage({ ...site, logo }, params.get("name"), params.get("v"));
  assert.equal(image.bytes.toString(), "hola");
  assert.equal(findImage({ ...site, logo }, "logo", "otra"), null);
  assert.equal(findImage({ ...site, logo }, "email", params.get("v")), null);
  assert.equal(page.site.nameImage, site.nameImage);
});

test("any Google font can be used, whatever the casing", () => {
  const font = findFont("  playfair  DISPLAY ");
  assert.equal(font, "Playfair Display");
  const content = { site: { ...site, look: { ...site.look, font } }, links };
  assert.equal(validateContent(content).site.look.font, font);
  assert.match(renderPage(content), /family=Playfair\+Display:wght@400;500;700/);
  assert.equal(findFont("Comic Sans"), null);
});

test("content saved by an older version is completed", () => {
  const { bio, ...old } = site;
  const { border, hoverText, ...colors } = site.colors;
  const look = { background: "gradient", cardShape: "pill", logoGlow: true, font: "original" };
  const upgraded = upgradeContent({ site: { ...old, logo: "/imagenes/logo.svg", colors, look }, links });
  validateContent(upgraded);
  assert.equal(upgraded.site.look.cardShape, "pill");
  assert.equal(upgraded.site.look.font, site.look.font);
  assert.equal(upgraded.site.logo, null);
  assert.equal(upgraded.site.colors.border, site.colors.accent);
});

test("the favicon falls back from the chosen one to the logo and the initial", () => {
  const favicon = "data:image/png;base64,ZmF2";
  const logoIcon = "data:image/png;base64,bG9nbw==";
  assert.equal(faviconUrl({ ...site, favicon, logoIcon }), favicon);
  assert.equal(faviconUrl({ ...site, logoIcon }), logoIcon);
  assert.match(decodeURIComponent(faviconUrl({ ...site, name: "ñandú" })), />Ñ</);
  const page = withImageUrls({ site: { ...site, favicon }, links });
  assert.match(renderPage(page), /rel="apple-touch-icon" href="\/api\/image\?name=favicon&amp;v=/);
});
