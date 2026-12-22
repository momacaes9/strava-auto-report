// Minimal Strava API client: refresh-token auth, GET and PUT.
const API = "https://www.strava.com/api/v3";
let access = null;
export let newRefreshToken = null;

async function token() {
  if (access && access.exp > Date.now() / 1000 + 60) return access.token;
  const res = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.STRAVA_CLIENT_ID,
      client_secret: process.env.STRAVA_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: newRefreshToken ?? process.env.STRAVA_REFRESH_TOKEN,
    }),
  });
  if (!res.ok) throw new Error(`Strava: token refresh failed (${res.status})`);
  const j = await res.json();
  if (j.refresh_token && j.refresh_token !== process.env.STRAVA_REFRESH_TOKEN) newRefreshToken = j.refresh_token;
  access = { token: j.access_token, exp: j.expires_at };
  return access.token;
}

export async function get(path) {
  const res = await fetch(API + path, { headers: { authorization: `Bearer ${await token()}` } });
  if (!res.ok) throw new Error(`Strava: ${res.status} on GET ${path}`);
  return res.json();
}

export async function put(path, body) {
  const res = await fetch(API + path, {
    method: "PUT",
    headers: { authorization: `Bearer ${await token()}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Strava: ${res.status} on PUT ${path}`);
  return res.json();
}
