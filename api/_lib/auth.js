import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";

const COOKIE = "__Host-pp_admin";
const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const MIN_PASSWORD = 12;

let cached = {};

export function isConfigured() {
  return (process.env.ADMIN_PASSWORD ?? "").length >= MIN_PASSWORD;
}

// La clave de firma sale de la contraseña: al cambiarla se cierran las sesiones
function sessionKey() {
  const password = process.env.ADMIN_PASSWORD;
  if (cached.password !== password) {
    cached = { password, key: scryptSync(password, "puente-papel-admin", 32) };
  }
  return cached.key;
}

const sha256 = (value) => createHash("sha256").update(value).digest();
const sign = (value) => createHmac("sha256", sessionKey()).update(value).digest("base64url");
const equal = (a, b) => timingSafeEqual(sha256(a), sha256(b));

export function passwordMatches(candidate) {
  return isConfigured() && typeof candidate === "string" && equal(candidate, process.env.ADMIN_PASSWORD);
}

function cookie(value, maxAge) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

export function sessionCookie(now = Date.now()) {
  const expires = String(now + SESSION_SECONDS * 1000);
  return cookie(`${expires}.${sign(expires)}`, SESSION_SECONDS);
}

export const expiredCookie = () => cookie("", 0);

export function isAuthenticated(request, now = Date.now()) {
  if (!isConfigured()) return false;
  const pair = (request.headers.get("cookie") ?? "")
    .split(/;\s*/)
    .find((part) => part.startsWith(`${COOKIE}=`));
  const [expires, signature] = pair?.slice(COOKIE.length + 1).split(".") ?? [];
  if (!expires || !signature || !equal(signature, sign(expires))) return false;
  return Number(expires) > now;
}
