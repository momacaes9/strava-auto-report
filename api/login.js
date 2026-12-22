// POST {password} -> sets the editor cookie for 30 days. GET -> {editor}. DELETE -> log out.
import { COOKIE, token, isEditor } from "./_token.js";

const same = (a, b) => a.length === b.length && [...a].reduce((d, c, i) => d | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0;

export async function GET(request) {
  return Response.json({ editor: await isEditor(request), configured: !!process.env.SITE_PASSWORD });
}

export async function POST(request) {
  const secret = process.env.SITE_PASSWORD;
  if (!secret) return Response.json({ ok: false, error: "no_password" }, { status: 500 });
  const { password = "" } = await request.json().catch(() => ({}));
  await new Promise((r) => setTimeout(r, 400)); // slows down guessing
  if (!same(String(password), secret)) return Response.json({ ok: false, error: "wrong" }, { status: 401 });
  return Response.json({ ok: true }, {
    headers: { "set-cookie": `${COOKIE}=${await token(secret)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}` },
  });
}

export function DELETE() {
  return Response.json({ ok: true }, { headers: { "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` } });
}
