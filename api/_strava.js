// Shared by the live endpoints: is Strava configured, and map an activity to the site's shape.
import { SPORT } from "../src/stats.mjs";
import { decodePolyline, thin } from "../scripts/gpx.mjs";
export const hasStrava = () => !!(process.env.STRAVA_CLIENT_ID && process.env.STRAVA_CLIENT_SECRET && process.env.STRAVA_REFRESH_TOKEN);
export const shape = (a) => ({
  id: a.id, n: a.name, s: SPORT(a.sport_type || a.type), d: a.start_date_local,
  km: +(a.distance / 1000).toFixed(2), mt: a.moving_time, et: a.elapsed_time,
  el: Math.round(a.total_elevation_gain || 0), hr: a.average_heartrate ? Math.round(a.average_heartrate) : null,
  mx: a.max_heartrate ? Math.round(a.max_heartrate) : null, cal: a.calories ?? null,
  in: !!(a.trainer || /virtual/i.test(a.sport_type || "")), ll: a.start_latlng?.length ? a.start_latlng : null,
  city: a.location_city || null, ph: a.total_photo_count || 0, src: "Strava",
  pts: a.map?.summary_polyline ? thin(decodePolyline(a.map.summary_polyline), 120) : undefined,
});
