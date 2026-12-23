const encoder = new TextEncoder();
const COOKIE = "orbyte_admin_session";
const SESSION_SECONDS = 60 * 60 * 8;

function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}
function getSecretMaterial(env) {
  const values = [env.ADMIN_USER_1, env.ADMIN_PASS_1, env.ADMIN_USER_2, env.ADMIN_PASS_2];
  if (values.some(v => typeof v !== "string" || !v.length)) throw new Error("Admin secrets are missing");
  return values.join("\u0000");
}
async function signingKey(env) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(getSecretMaterial(env)));
  return crypto.subtle.importKey("raw", digest, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function createSession(env, username) {
  const payload = b64url(encoder.encode(JSON.stringify({ username, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })));
  const signature = await crypto.subtle.sign("HMAC", await signingKey(env), encoder.encode(payload));
  return payload + "." + b64url(new Uint8Array(signature));
}
async function readSession(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([^;]+)"));
  if (!match) return null;
  const parts = match[1].split(".");
  if (parts.length !== 2) return null;
  try {
    const key = await signingKey(env);
    const valid = await crypto.subtle.verify("HMAC", key, fromB64url(parts[1]), encoder.encode(parts[0]));
    if (!valid) return null;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(parts[0])));
    if (!data.username || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch { return null; }
}
function cookieHeader(value, maxAge) {
  return COOKIE + "=" + value + "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + maxAge;
}
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });
}
export { createSession, readSession, cookieHeader, json, SESSION_SECONDS };