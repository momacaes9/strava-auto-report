// Builds site/data.json from Strava: every activity since the account started (summary fields only).
import { writeFileSync, readFileSync } from "node:fs";
import * as strava from "./strava.mjs";
import { SPORT } from "./stats.mjs";
import { decodePolyline, thin } from "../scripts/gpx.mjs";

const all = [];
for (let page = 1; page < 60; page++) {
  const batch = await strava.get(`/athlete/activities?per_page=200&page=${page}`);
  all.push(...batch);
  if (batch.length < 200) break;
}
const athlete = await strava.get("/athlete");
const cfg = JSON.parse(readFileSync(new URL("../site.config.json", import.meta.url), "utf8"));
const acts = all.map((a) => ({
  id: a.id, n: a.name, s: SPORT(a.sport_type || a.type), d: a.start_date_local,
  km: +(a.distance / 1000).toFixed(2), mt: a.moving_time, et: a.elapsed_time,
  el: Math.round(a.total_elevation_gain || 0), hr: a.average_heartrate ? Math.round(a.average_heartrate) : null,
  w: a.average_watts ? Math.round(a.average_watts) : null, in: !!(a.trainer || /virtual/i.test(a.sport_type || "")),
  mx: a.max_heartrate ? Math.round(a.max_heartrate) : null, cal: a.calories ?? null,
  ll: a.start_latlng?.length ? a.start_latlng : null, city: a.location_city || null,
  pts: a.map?.summary_polyline ? thin(decodePolyline(a.map.summary_polyline), 120) : undefined,
}));
writeFileSync(new URL("../site/data.json", import.meta.url), JSON.stringify({
  updated: new Date().toISOString(), source: "Strava", athlete: { name: cfg.name || athlete.firstname, id: athlete.id, city: athlete.city }, cfg, acts,
}));
console.log(`${acts.length} activities exported.`);
