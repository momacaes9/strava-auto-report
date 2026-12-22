// One-time setup: sends you to Strava to approve, then shows the refresh token to paste into Vercel.
// Only works after the schedule password was typed on this device.
import { isEditor } from "./_token.js";
const page = (body) => new Response(`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Strava setup</title><body style="font:17px/1.6 system-ui;max-width:640px;margin:40px auto;padding:0 16px;color:#13294B">${body}</body>`, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
export async function GET(request) {
  if (!(await isEditor(request))) return page(`<h2>Log in first</h2><p>Open the site, click <b>Edit</b> in the schedule, type the password, then come back to this page.</p>`);
  const id = process.env.STRAVA_CLIENT_ID, secret = process.env.STRAVA_CLIENT_SECRET;
  if (!id || !secret) return page(`<h2>Missing keys</h2><p>Add <code>STRAVA_CLIENT_ID</code> and <code>STRAVA_CLIENT_SECRET</code> on Vercel and redeploy first.</p>`);
  const url = new URL(request.url), code = url.searchParams.get("code");
  if (!code) {
    const go = new URL("https://www.strava.com/oauth/authorize");
    Object.entries({ client_id: id, response_type: "code", redirect_uri: url.origin + url.pathname, approval_prompt: "force", scope: "read,activity:read_all,activity:write" }).forEach(([k, v]) => go.searchParams.set(k, v));
    return Response.redirect(go, 302);
  }
  const r = await fetch("https://www.strava.com/oauth/token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_id: id, client_secret: secret, code, grant_type: "authorization_code" }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.refresh_token) return page(`<h2>Strava refused</h2><p>Try again from the start. (${r.status})</p>`);
  const scope = url.searchParams.get("scope") || "";
  return page(`<h2>Connected ✓ ${j.athlete?.firstname ? "— " + String(j.athlete.firstname).replace(/[<>&]/g, "") : ""}</h2>
<p>Copy this and save it on Vercel as <code>STRAVA_REFRESH_TOKEN</code> (Sensitive), then redeploy:</p>
<input readonly value="${j.refresh_token}" onclick="this.select()" style="width:100%;font:16px monospace;padding:12px;border:2px solid #4B9CD3;border-radius:10px">
${scope.includes("activity:read_all") ? "" : "<p style='color:#c8363b'>You unchecked “View data about your private activities”. Start again and leave every box checked.</p>"}
<p>Don't share this token: it gives access to your Strava.</p>`);
}
