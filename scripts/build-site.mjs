// Vercel build: exports your Strava activities into site/data.json.
// Without Strava keys the site ships with demo data instead of failing.
if (!process.env.STRAVA_REFRESH_TOKEN) {
  console.log("No STRAVA_REFRESH_TOKEN: publishing with demo data.");
} else {
  await import("../src/export.mjs");
}
