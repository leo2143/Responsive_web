import { setTimeout as sleep } from "node:timers/promises";
import { expiredCookie, isConfigured, MIN_PASSWORD, passwordMatches, sessionCookie } from "../_lib/auth.js";
import { error, json, readJson } from "../_lib/http.js";

export async function POST(request) {
  if (!isConfigured()) {
    return error(503, `Falta configurar ADMIN_PASSWORD en Vercel (mínimo ${MIN_PASSWORD} caracteres).`);
  }
  const body = await readJson(request);
  if (!passwordMatches(body?.password)) {
    await sleep(1000); // frena los intentos por fuerza bruta
    return error(401, "Contraseña incorrecta.");
  }
  return json({ ok: true }, { headers: { "Set-Cookie": sessionCookie() } });
}

export function DELETE() {
  return json({ ok: true }, { headers: { "Set-Cookie": expiredCookie() } });
}
