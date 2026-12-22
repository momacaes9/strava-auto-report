// One-time authorization on your computer. Saves STRAVA_REFRESH_TOKEN in .env.local.
// Scopes: read everything (incl. "only me") and write titles/descriptions.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { exec } from "node:child_process";

const id = process.env.STRAVA_CLIENT_ID, secret = process.env.STRAVA_CLIENT_SECRET;
if (!id || !secret) { console.error("Fill STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET in .env.local first."); process.exit(1); }
const redirect = "http://localhost:8721/callback";
const url = `https://www.strava.com/oauth/authorize?client_id=${id}&response_type=code&redirect_uri=${encodeURIComponent(redirect)}&approval_prompt=force&scope=read,activity:read_all,activity:write`;

const server = createServer(async (req, res) => {
  const code = new URL(req.url, redirect).searchParams.get("code");
  if (!code) { res.end("No code."); return; }
  const r = await fetch("https://www.strava.com/oauth/token", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: id, client_secret: secret, code, grant_type: "authorization_code" }),
  });
  const j = await r.json();
  if (!j.refresh_token) { res.end("Failed: " + JSON.stringify(j)); process.exit(1); }
  let env = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
  env = env.replace(/^STRAVA_REFRESH_TOKEN=.*\n?/m, "") + `STRAVA_REFRESH_TOKEN=${j.refresh_token}\n`;
  writeFileSync(".env.local", env);
  res.end("Done! You can close this tab.");
  console.log(`Authorized as ${j.athlete?.firstname ?? "athlete"} (id ${j.athlete?.id}). Token saved in .env.local.`);
  server.close();
});
server.listen(8721, () => {
  console.log("Opening Strava... if nothing opens, visit:\n" + url);
  exec(`${process.platform === "win32" ? "start \"\"" : process.platform === "darwin" ? "open" : "xdg-open"} "${url}"`);
});
