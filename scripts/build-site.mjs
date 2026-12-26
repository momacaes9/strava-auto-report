// Vercel build. site/data.json in the repo already holds your activities (Strava list + Garmin + the daily Mac sync).
// If Strava API keys are set, try a fresh export; if Strava refuses (the API is paid), keep the committed data
// instead of failing the deploy.
if (!process.env.STRAVA_REFRESH_TOKEN) {
  console.log("No Strava API keys: publishing site/data.json from the repo.");
} else {
  try {
    await import("../src/export.mjs");
  } catch (e) {
    console.warn(`Strava export skipped (${e.message}). Publishing site/data.json from the repo.`);
    process.exitCode = 0;
  }
}
