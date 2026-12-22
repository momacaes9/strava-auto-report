// Session cookie = HMAC of a fixed text keyed by SITE_PASSWORD.
// It proves the password was typed; changing SITE_PASSWORD logs every device out.
export const COOKIE = "site_session";
export async function token(secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("site-session-v1"));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function isEditor(request) {
  const secret = process.env.SITE_PASSWORD;
  if (!secret) return false;
  const got = (request.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  return !!got && got === (await token(secret));
}
