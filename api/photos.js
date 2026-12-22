// Photo wall: the athlete's own Strava photos from recent activities (cached 1 h).
import * as strava from "../src/strava.mjs";
import { hasStrava } from "./_strava.js";
export async function GET() {
  if (!hasStrava()) return Response.json({ live: false, photos: [] });
  try {
    const acts = [];
    for (let page = 1; page <= 3; page++) {
      const b = await strava.get(`/athlete/activities?per_page=100&page=${page}`);
      acts.push(...b.filter((a) => a.total_photo_count > 0));
      if (b.length < 100) break;
    }
    const photos = [];
    for (const a of acts.slice(0, 40)) {
      const ps = await strava.get(`/activities/${a.id}/photos?size=1000&photo_sources=true`).catch(() => []);
      for (const p of ps) {
        const url = p.urls?.["1000"] || Object.values(p.urls || {}).pop();
        if (url && !p.video_url) photos.push({ url, w: p.sizes?.["1000"]?.[0], h: p.sizes?.["1000"]?.[1], act: a.id, n: a.name, d: a.start_date_local, s: a.sport_type, city: a.location_city, cap: p.caption || "" });
      }
    }
    return Response.json({ live: true, photos }, { headers: { "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch (e) {
    return Response.json({ live: false, photos: [], error: String(e.message || e) }, { status: 502 });
  }
}
