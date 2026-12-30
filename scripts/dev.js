// Servidor local: imita las rutas de Vercel, sin cuenta ni Blob.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
const PORT = Number(process.env.PORT ?? 3000);
const ORIGIN = `http://localhost:${PORT}`;
const ROUTES = new Set(["/api/page", "/api/image", "/api/admin/session", "/api/admin/content"]);
const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
};
// Lo único que se sirve como archivo
const PUBLIC = /^\/((admin|imagenes|favicon|css files)\/[\w.-]+|color\.js|fonts\.js|look\.js|render-page\.js)$/;

// npm run dev -- puente-papel   abre esa marca; sin nombre, una marca nueva
const brand = process.argv[2];
if (brand) process.env.BRAND = brand;
await import("../brands/index.js"); // avisa enseguida si la marca no existe

process.env.LOCAL_CONTENT_FILE = fileURLToPath(new URL(`.local-content-${brand ?? "nueva"}.json`, ROOT));
process.env.ADMIN_PASSWORD ??= "puente-papel-local";

async function runFunction(url, req) {
  const route = await import(new URL(`.${url.pathname}.js`, ROOT).href);
  const handler = route[req.method];
  if (!handler) return new Response(null, { status: 405 });
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  return handler(new Request(url, { method: req.method, headers: req.headers, body }));
}

async function serveFile(pathname) {
  if (!PUBLIC.test(pathname)) return new Response("No encontrado", { status: 404 });
  try {
    const file = await readFile(new URL(`.${pathname}`, ROOT));
    const type = TYPES[extname(pathname)] ?? "application/octet-stream";
    return new Response(file, { headers: { "Content-Type": type, "Cache-Control": "no-store" } });
  } catch {
    return new Response("No encontrado", { status: 404 });
  }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, ORIGIN);
    if (url.pathname === "/") url.pathname = "/api/page";
    if (/^\/admin\/?$/.test(url.pathname)) url.pathname = "/admin/index.html";
    const response = ROUTES.has(url.pathname)
      ? await runFunction(url, req)
      : await serveFile(decodeURIComponent(url.pathname));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});

server.on("error", (err) => {
  if (err.code !== "EADDRINUSE") throw err;
  console.error(`El puerto ${PORT} está ocupado. Cerrá el otro programa o definí PORT con otro número.`);
  process.exit(1);
});

server.listen(PORT, "localhost", () => {
  console.log(`\n  Sitio:       ${ORIGIN}\n  Admin:       ${ORIGIN}/admin\n  Contraseña:  ${process.env.ADMIN_PASSWORD}\n`);
});
