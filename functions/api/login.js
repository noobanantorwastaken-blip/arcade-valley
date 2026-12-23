import { createSession, cookieHeader, json, SESSION_SECONDS } from "./_auth.js";

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const username = String(body.username || "");
    const password = String(body.password || "");
    const matches =
      (username === env.ADMIN_USER_1 && password === env.ADMIN_PASS_1) ||
      (username === env.ADMIN_USER_2 && password === env.ADMIN_PASS_2);
    if (!matches) return json({ error: "Incorrect username or password." }, 401);
    const token = await createSession(env, username);
    return json({ ok: true, username }, 200, { "Set-Cookie": cookieHeader(token, SESSION_SECONDS) });
  } catch {
    return json({ error: "Login is temporarily unavailable. Check the Cloudflare secret names and deployment." }, 503);
  }
}