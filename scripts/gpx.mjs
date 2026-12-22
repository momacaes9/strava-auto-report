// Routes for the map. Drop GPX files (Garmin Connect: activity → ⚙ → Export to GPX) in data/gpx/.
// Each file is matched to the activity that started within 15 minutes of it.
import { readdirSync, readFileSync, existsSync } from "node:fs";

/** Keeps at most n points, evenly spaced, rounded to ~10 m. */
export function thin(pts, n = 160) {
  const step = Math.max(1, Math.ceil(pts.length / n));
  return pts.filter((_, i) => i % step === 0 || i === pts.length - 1).map(([a, b]) => [+a.toFixed(4), +b.toFixed(4)]);
}

/** Google encoded polyline (Strava summary_polyline) -> [[lat,lng]]. */
export function decodePolyline(str = "") {
  const out = []; let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const k of [0, 1]) {
      let b, shift = 0, res = 0;
      do { b = str.charCodeAt(i++) - 63; res |= (b & 31) << shift; shift += 5; } while (b >= 32);
      const d = res & 1 ? ~(res >> 1) : res >> 1;
      if (k === 0) lat += d; else lng += d;
    }
    out.push([lat / 1e5, lng / 1e5]);
  }
  return out;
}

export function attachGpx(acts, dir = "data/gpx") {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const f of readdirSync(dir).filter((x) => x.toLowerCase().endsWith(".gpx"))) {
    const xml = readFileSync(`${dir}/${f}`, "utf8");
    const pts = [...xml.matchAll(/<trkpt[^>]*lat="([-\d.]+)"[^>]*lon="([-\d.]+)"/g)].map((m) => [+m[1], +m[2]]);
    const t = xml.match(/<trkpt[\s\S]*?<time>([^<]+)<\/time>/)?.[1];
    if (pts.length < 2 || !t) continue;
    const start = Date.parse(t);
    // Garmin CSV times are local, GPX times are UTC: allow any whole-hour offset up to 14 h
    const near = (x) => { const diff = Math.abs(Date.parse(x.d + "Z") - start); const off = diff % 3600e3; return diff < 14.5 * 3600e3 && (off < 15 * 60e3 || off > 45 * 60e3); };
    const a = acts.filter((x) => !x.pts && near(x)).sort((p, q) => Math.abs(Date.parse(p.d + "Z") - start) - Math.abs(Date.parse(q.d + "Z") - start))[0];
    if (!a) { console.log(`GPX ${f}: no matching activity`); continue; }
    a.pts = thin(pts); a.ll = a.pts[0]; n++;
  }
  console.log(`${n} GPX routes attached.`);
  return n;
}
