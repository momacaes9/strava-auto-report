// Every page except the login screen needs the session cookie.
import { next } from "@vercel/functions";
import { COOKIE, token } from "./api/_token.js";

export const config = { matcher: ["/((?!login|api/login|favicon).*)"] };

export default async function middleware(request) {
  const secret = process.env.SITE_PASSWORD;
  if (!secret) return new Response("Defina SITE_PASSWORD nas variáveis da Vercel.", { status: 503 });
  const cookie = request.headers.get("cookie") || "";
  const got = cookie.split(/;\s*/).find((c) => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  if (got && got === (await token(secret))) return next();
  const url = new URL(request.url);
  if (url.pathname.endsWith(".json")) return new Response("Unauthorized", { status: 401 });
  return Response.redirect(new URL(`/login?next=${encodeURIComponent(url.pathname)}`, url), 302);
}
