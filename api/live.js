// Latest Strava activities, fetched on request (cached 5 min at the edge), so new workouts show up without a deploy.
import * as strava from "../src/strava.mjs";
import { hasStrava, shape } from "./_strava.js";
export async function GET() {
  if (!hasStrava()) return Response.json({ live: false, acts: [] });
  try {
    const acts = (await strava.get("/athlete/activities?per_page=60")).map(shape);
    return Response.json({ live: true, at: new Date().toISOString(), acts }, { headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch (e) {
    return Response.json({ live: false, acts: [], error: String(e.message || e) }, { status: 502 });
  }
}
