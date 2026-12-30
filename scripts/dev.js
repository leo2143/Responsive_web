// Servidor local: imita las rutas de Vercel. Lo arranca scripts/watch.js, que
// también levanta la base de datos.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
const PORT = Number(process.env.PORT ?? 3000);
const ORIGIN = `http://localhost:${PORT}`;
const ROUTES = new Set([
  "/api/page",
  "/api/image",
  "/api/admin/session",
  "/api/admin/brands",
  "/api/admin/content",
  "/api/admin/history",
]);
const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};
// Lo único que se sirve como archivo
const PUBLIC = /^\/((admin|imagenes|styles)\/[\w.-]+|(color|fonts|look|render-page|slug)\.js)$/;

process.env.LOCAL_FILES_DIR = fileURLToPath(new URL(".local-files/", ROOT));
process.env.ADMIN_PASSWORD ??= "clave-local-123";

// Las mismas reglas que "rewrites" en vercel.json
function rewrite(url) {
  const [, first, second, third] = url.pathname.split("/");
  if (url.pathname === "/") url.pathname = "/api/page";
  else if (/^\/admin(\/|\/marcas\/[^/]+)?$/.test(url.pathname)) url.pathname = "/admin/index.html";
  else if (first === "media" && third) {
    url.pathname = "/api/image";
    url.searchParams.set("brand", second);
    url.searchParams.set("file", third);
  } else if (/^\/[a-z0-9-]+$/.test(url.pathname)) {
    url.pathname = "/api/page";
    url.searchParams.set("slug", first);
  }
}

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
    rewrite(url);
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
