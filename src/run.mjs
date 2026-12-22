// One pass: finds new activities with a Strava-made title and writes title + report.
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import * as strava from "./strava.mjs";
import { compare, isDefaultTitle } from "./stats.mjs";
import { write } from "./writer.mjs";

const DRY = !!process.env.DRY_RUN;
const LOOKBACK_DAYS = Number(process.env.LOOKBACK_DAYS || 3);
const MIN_MINUTES = Number(process.env.MIN_MINUTES || 15);
const STATE = new URL("../state.json", import.meta.url);
const MARK = "🤖 auto-report";

const state = (() => { try { return JSON.parse(readFileSync(STATE, "utf8")); } catch { return { done: [] }; } })();
const now = Math.floor(Date.now() / 1000);

// 10 weeks of history (1 request per 200 activities)
const history = [];
for (let page = 1; page <= 3; page++) {
  const batch = await strava.get(`/athlete/activities?after=${now - 70 * 864e2}&per_page=200&page=${page}`);
  history.push(...batch);
  if (batch.length < 200) break;
}

const fresh = history.filter((a) =>
  a.start_date && now - Date.parse(a.start_date) / 1000 < LOOKBACK_DAYS * 864e2 &&
  !state.done.includes(a.id) && a.moving_time >= MIN_MINUTES * 60 && isDefaultTitle(a.name));
console.log(`${history.length} activities in 10 weeks, ${fresh.length} to write.`);

// Your own pattern: recent activities whose title you wrote yourself and that have a description.
let examples = null;
async function loadExamples() {
  const mine = history.filter((a) => !isDefaultTitle(a.name)).slice(0, 12);
  const out = [];
  for (const a of mine) {
    const d = await strava.get(`/activities/${a.id}`);
    if (d.description && d.description.length > 20) out.push({ name: d.name, description: d.description.replace(MARK, "").trim() });
    if (out.length >= 6) break;
  }
  return out;
}

for (const a of fresh) {
  const detail = await strava.get(`/activities/${a.id}`);
  if (!isDefaultTitle(detail.name) || (detail.description || "").includes(MARK)) { state.done.push(a.id); continue; }
  examples ??= await loadExamples();
  const { title, description } = await write(compare(detail, history), examples);
  // Keep anything you already typed in the description, report goes below it.
  const body = detail.description ? `${detail.description.trim()}\n\n${description}` : description;
  console.log(`\n#${a.id} ${detail.name} -> ${title}\n${body}`);
  if (!DRY) { await strava.put(`/activities/${a.id}`, { name: title, description: body }); state.done.push(a.id); }
}

state.done = state.done.slice(-500);
if (!DRY) writeFileSync(STATE, JSON.stringify(state, null, 1) + "\n");
// Strava may rotate the refresh token: tell the workflow so it can save it.
if (strava.newRefreshToken && process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `rotated=true\n`);
if (strava.newRefreshToken) console.log("Note: Strava returned a new refresh token. Update STRAVA_REFRESH_TOKEN.");
