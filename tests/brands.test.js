import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";
import { defaultContent } from "../default-content.js";
import { slugify } from "../slug.js";

const PNG = "data:image/png;base64,aG9sYQ==";
const folder = await mkdtemp(join(tmpdir(), "linktree-"));
const server = await MongoMemoryServer.create();
process.env.MONGODB_URI = server.getUri();
process.env.LOCAL_FILES_DIR = folder;
process.env.ADMIN_PASSWORD = "una-clave-de-prueba";

const store = await import("../api/_lib/brands.js");
const { database } = await import("../api/_lib/db.js");
const { ConflictError, ValidationError } = await import("../api/_lib/errors.js");
const { readImage } = await import("../api/_lib/media.js");
const page = await import("../api/page.js");
const image = await import("../api/image.js");
const { sessionCookie } = await import("../api/_lib/auth.js");
const api = {
  brands: await import("../api/admin/brands.js"),
  content: await import("../api/admin/content.js"),
  history: await import("../api/admin/history.js"),
};

let db;
before(async () => {
  db = await database();
});
beforeEach(async () => {
  await db.brands.deleteMany({});
  await db.versions.deleteMany({});
});
after(async () => {
  await db.client.close();
  await server.stop();
  await rm(folder, { recursive: true });
});

const named = (name, site = {}) => ({ ...defaultContent, site: { ...defaultContent.site, name, ...site } });
const save = async (slug, content) => {
  const brand = await store.findBrand(slug);
  return store.saveContent(brand, content, brand.version);
};
const visit = (path, host = "app.test") => page.GET(new Request(`https://${host}${path}`, { headers: { host } }));
const call = (handler, query = "", body) =>
  handler(
    new Request(`https://app.test/api${query}`, {
      method: body ? "POST" : "GET",
      headers: { cookie: sessionCookie().split(";")[0], "content-type": "application/json", host: "app.test" },
      body: body && JSON.stringify(body),
    }),
  );

test("each brand has its own page, by link and by domain", async () => {
  await store.createBrand({ name: "Café", slug: "cafe" });
  await store.createBrand({ name: "Librería", slug: "libreria" });
  assert.equal((await visit("/cafe")).status, 404, "not published until its first save");

  await save("cafe", named("Café"));
  await save("libreria", named("Librería"));
  await store.updateBrand("libreria", { domains: ["Libreria.com"] });

  assert.match(await (await visit("/cafe")).text(), /<title>Café</);
  assert.match(await (await visit("/libreria")).text(), /<title>Librería</);
  assert.match(await (await visit("/", "libreria.com")).text(), /<title>Librería</);
  assert.equal((await visit("/")).status, 404);
  assert.equal((await visit("/nadie")).status, 404);
});

test("links and domains cannot be repeated or reserved", async () => {
  await store.createBrand({ name: "Uno", slug: "uno", domains: ["uno.com"] });
  await store.createBrand({ name: "Dos", slug: "dos" });
  await assert.rejects(store.createBrand({ name: "Uno", slug: "uno" }), /ya usa ese link/);
  await assert.rejects(store.updateBrand("dos", { slug: "uno" }), /ya usa ese link/);
  await assert.rejects(store.updateBrand("dos", { domains: ["uno.com"] }), /ya usa ese dominio/);
  for (const slug of ["admin", "api", "Con Espacios", "-guion", "", "../x"]) {
    await assert.rejects(store.createBrand({ name: "X", slug }), ValidationError, slug);
  }
  await assert.rejects(store.updateBrand("dos", { domains: ["https://dos.com/x"] }), ValidationError);
});

test("a paused brand is not visible and can come back", async () => {
  await store.createBrand({ name: "Café", slug: "cafe" });
  await save("cafe", named("Café"));
  await store.updateBrand("cafe", { active: false });
  assert.equal((await visit("/cafe")).status, 404);
  await store.updateBrand("cafe", { active: true });
  assert.equal((await visit("/cafe")).status, 200);
});

test("keeps the last ten versions of each brand, separately", async () => {
  await store.createBrand({ name: "Café", slug: "cafe" });
  await store.createBrand({ name: "Otra", slug: "otra" });
  await save("otra", named("Otra 0"));
  await save("otra", named("Otra 1"));
  for (let i = 0; i <= 12; i += 1) await save("cafe", named(`Café ${i}`));

  const cafe = await store.findBrand("cafe");
  const history = await store.listHistory(cafe);
  assert.equal(history.length, 10);
  assert.equal((await store.readHistory(cafe, history[0].version)).site.name, "Café 11");
  assert.equal((await store.readHistory(cafe, history.at(-1).version)).site.name, "Café 2");
  assert.equal((await store.listHistory(await store.findBrand("otra"))).length, 1);
});

test("an outdated save is rejected and changes nothing", async () => {
  await store.createBrand({ name: "Café", slug: "cafe" });
  const stale = await store.findBrand("cafe");
  await save("cafe", named("Nueva"));
  await assert.rejects(store.saveContent(stale, named("Vieja"), 0), ConflictError);
  assert.equal((await store.findBrand("cafe")).content.site.name, "Nueva");
});

test("images are stored as files, and one brand cannot use another's", async () => {
  await store.createBrand({ name: "Café", slug: "cafe" });
  await store.createBrand({ name: "Otra", slug: "otra" });
  const { content } = await save("cafe", named("Café", { logo: PNG }));
  const { logo } = content.site;
  assert.match(logo, /^\/media\/[0-9a-f]{24}\/[0-9a-f]{32}\.png$/);

  const response = await image.GET(new Request(`https://app.test${logo}`));
  assert.equal(await response.text(), "hola");
  assert.equal(response.headers.get("content-type"), "image/png");
  await assert.rejects(save("otra", named("Otra", { logo })), ValidationError);
  assert.equal(await readImage("../..", "x"), null);
});

test("unused images are deleted once no version needs them", async () => {
  await store.createBrand({ name: "Café", slug: "cafe" });
  await save("cafe", named("Con logo", { logo: PNG }));
  const id = String((await store.findBrand("cafe"))._id);
  const files = join(folder, "marcas", id);
  const [file] = await readdir(files);
  await utimes(join(files, file), new Date(0), new Date(0));

  for (let i = 0; i < 10; i += 1) await save("cafe", named(`Sin logo ${i}`));
  assert.equal((await readdir(files)).length, 1, "a kept version still uses it");
  await save("cafe", named("Última"));
  assert.equal((await readdir(files)).length, 0);
});

test("pages stay online from their copy when the database fails", async () => {
  await store.createBrand({ name: "Café", slug: "cafe" });
  await store.createBrand({ name: "Pausada", slug: "pausada" });
  await save("cafe", named("Café"));
  await save("pausada", named("Pausada"));
  await store.updateBrand("cafe", { slug: "cafe-norte", domains: ["cafe.com"] });
  await store.updateBrand("pausada", { active: false });

  const { findOne } = db.brands;
  db.brands.findOne = () => Promise.reject(new Error("sin base"));
  try {
    assert.match(await (await visit("/cafe-norte")).text(), /<title>Café</);
    assert.match(await (await visit("/", "cafe.com")).text(), /<title>Café</);
    assert.equal((await visit("/cafe")).status, 503, "the old link has no copy");
    assert.equal((await visit("/pausada")).status, 503, "a paused brand has no copy");
  } finally {
    db.brands.findOne = findOne;
  }
});

test("the page saved before having brands can be imported once", async () => {
  const old = named("Mi Página", { logo: PNG });
  await writeFile(join(folder, "content-development.json"), JSON.stringify(old));
  assert.equal((await (await call(api.brands.GET)).json()).canImport, true);
  assert.equal((await call(api.brands.POST, "", { import: true })).status, 201);
  assert.match(await (await visit("/")).text(), /<title>Mi Página</);
  assert.match(await (await visit("/mi-pagina")).text(), /class="logo" src="\/media\//);
  assert.equal((await (await call(api.brands.GET)).json()).canImport, false);
  assert.equal((await call(api.brands.POST, "", { import: true })).status, 409);
  await readFile(join(folder, "content-development.json"));
});

test("every admin endpoint requires a session", async () => {
  for (const [name, handlers] of Object.entries(api)) {
    for (const [method, handler] of Object.entries(handlers)) {
      const response = await handler(new Request("https://app.test/api?slug=cafe", { method }));
      assert.equal(response.status, 401, `${name} ${method}`);
    }
  }
});

test("names become readable links", () => {
  assert.equal(slugify("  Ñandú & Café, S.R.L. "), "nandu-cafe-s-r-l");
  assert.equal(slugify("¡¿?!"), "");
});
