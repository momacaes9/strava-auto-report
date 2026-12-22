// The session cookie is an HMAC of a fixed text with SITE_PASSWORD as key:
// it proves the password was typed, and changing SITE_PASSWORD logs everyone out.
export const COOKIE = "site_session";
export async function token(secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("site-session-v1"));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
