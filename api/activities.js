// Activities pasted from strava.com/athlete/training through the site's Sync dialog.
// GET is public (the site merges them in); PUT needs the schedule password.
import { put, get } from "@vercel/blob";
import { isEditor } from "./_token.js";
const PATH = "strava-activities.json";
const hasStore = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const SPORTS = ["run", "ride", "swim", "walk", "strength", "other"];

export async function GET() {
  if (!hasStore()) return Response.json({ acts: [], storage: false });
  try {
    const r = await get(PATH, { access: "private", useCache: false });
    const data = r?.stream ? await new Response(r.stream).json() : { acts: [] };
    return Response.json(data, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ acts: [] });
  }
}

export async function PUT(request) {
  if (!(await isEditor(request))) return Response.json({ error: "locked" }, { status: 401 });
  if (!hasStore()) return Response.json({ error: "no_storage" }, { status: 503 });
  const body = await request.json().catch(() => null);
  if (!Array.isArray(body?.acts) || body.acts.length > 5000) return Response.json({ error: "bad_request" }, { status: 400 });
  const num = (v, max) => (Number.isFinite(+v) && +v >= 0 && +v <= max ? +v : 0);
  const acts = body.acts.filter((a) => SPORTS.includes(a?.s) && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(a?.d)).map((a) => ({
    id: /^\d{1,15}$/.test(String(a.id ?? "")) ? +a.id : undefined, n: String(a.n ?? "").slice(0, 120), s: a.s, d: a.d,
    km: num(a.km, 1000), mt: num(a.mt, 360000), et: num(a.mt, 360000), el: num(a.el, 20000), src: "Strava", ...(a.outlier === true && { outlier: true }),
  })).map((a) => ({ ...a, url: a.id ? `https://www.strava.com/activities/${a.id}` : undefined }));
  const m = body.model, P = Array.isArray(m?.predict) ? m.predict.slice(0, 5).map((x) => ({ km: num(x.km, 200), pace: num(x.pace, 3600), time: num(x.time, 360000) })) : null;
  const model = P ? { at: String(m.at || "").slice(0, 40), runs: num(m.runs, 1e5), outliers: num(m.outliers, 1e5), trend: Number.isFinite(+m.trend) ? +m.trend : 0, predict: P } : undefined;
  const data = { syncedAt: new Date().toISOString(), acts, ...(model && { model }) };
  await put(PATH, JSON.stringify(data), { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json" });
  return Response.json({ ok: true, count: acts.length, syncedAt: data.syncedAt });
}
