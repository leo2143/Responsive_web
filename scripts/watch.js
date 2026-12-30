// Reinicia scripts/dev.js cuando cambia el código. Compara las fechas de los
// archivos porque `node --watch` pierde los que git reemplaza al hacer pull.
import { spawn } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const CODE = [".js"]; // el resto se lee del disco en cada pedido
const IGNORED = new Set(["node_modules", ".git", "tests"]);

function snapshot(folder = ROOT) {
  return readdirSync(folder, { withFileTypes: true })
    .filter(({ name }) => !IGNORED.has(name))
    .map((entry) => {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) return snapshot(path);
      return CODE.includes(extname(path)) ? `${path}:${statSync(path).mtimeMs}` : "";
    })
    .join("|");
}

let child;
function start() {
  const server = fileURLToPath(new URL("dev.js", import.meta.url));
  child = spawn(process.execPath, [server, ...process.argv.slice(2)], { stdio: "inherit" });
}

function stop(then) {
  if (child.exitCode !== null || child.signalCode !== null) return then();
  child.once("exit", then);
  child.kill();
}

let last = snapshot();
setInterval(() => {
  let current;
  try {
    current = snapshot();
  } catch {
    return; // git está reemplazando archivos: se vuelve a mirar en un momento
  }
  if (current === last) return;
  last = current;
  console.log("Cambió el código, reiniciando…");
  stop(start);
}, 700);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stop(() => process.exit()));
}

start();
