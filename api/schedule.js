// The training schedule, stored as one JSON file in Vercel Blob.
// Anyone can read it; only the editor (password cookie) can save it.
import { put, get } from "@vercel/blob";
import { isEditor } from "./_token.js";

const PATH = "schedule.json";
// A private store (the Vercel default) keeps the file unreadable except through this API.
const hasStore = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const SPORTS = new Set(["run", "ride", "swim", "strength", "walk", "other", "rest"]);

export async function GET() {
  if (!hasStore()) return Response.json({ days: {}, storage: false });
  try {
    const r = await get(PATH, { access: "private", useCache: false });
    const data = r?.stream ? await new Response(r.stream).json() : { days: {} };
    return Response.json({ ...data, storage: true }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ days: {}, storage: true }); // nothing saved yet
  }
}

export async function PUT(request) {
  if (!(await isEditor(request))) return Response.json({ error: "locked" }, { status: 401 });
  if (!hasStore()) return Response.json({ error: "no_storage" }, { status: 503 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.days !== "object") return Response.json({ error: "bad" }, { status: 400 });
  // keep only well-formed sessions, with short text
  const days = {};
  for (const [d, list] of Object.entries(body.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Array.isArray(list)) continue;
    const clean = list.slice(0, 6).filter((x) => SPORTS.has(x?.s)).map((x) => ({
      s: x.s, t: String(x.t || "").slice(0, 80), min: Math.max(0, Math.min(600, Math.round(Number(x.min) || 0))),
      km: Math.max(0, Math.min(300, Number(x.km) || 0)), note: String(x.note || "").slice(0, 300),
    }));
    if (clean.length) days[d] = clean;
  }
  await put(PATH, JSON.stringify({ days, updated: new Date().toISOString() }), {
    access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json",
  });
  return Response.json({ ok: true });
}
