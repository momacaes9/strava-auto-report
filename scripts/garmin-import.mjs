// Turns a Garmin Connect "Activities.csv" export into site/data.json.
// Usage: node scripts/garmin-import.mjs data/garmin-activities.csv
import { readFileSync, writeFileSync, statSync } from "node:fs";
import { attachGpx } from "./gpx.mjs";

const file = process.argv[2] || "data/garmin-activities.csv";
const cfg = JSON.parse(readFileSync("site.config.json", "utf8"));

function parseCSV(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); if (row.some((x) => x)) rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.replace(/^\uFEFF/, ""), r[i]])));
}

const num = (v) => { if (!v || v === "--") return null; const n = Number(String(v).replace(/[,']/g, "")); return Number.isFinite(n) ? n : null; };
const secs = (v) => { if (!v || v === "--") return null; const p = v.split(":").map(Number); return Math.round(p.reduce((s, x) => s * 60 + x, 0)); };
const sport = (t) => /swim/i.test(t) ? "swim" : /cycl|bike|ride/i.test(t) ? "ride" : /run/i.test(t) ? "run" : /strength|weight/i.test(t) ? "strength" : /walk|hik/i.test(t) ? "walk" : "other";
const place = (title) => Object.keys(cfg.places || {}).find((p) => title.includes(p)) || null;

const acts = parseCSV(readFileSync(file, "utf8")).map((r, i) => {
  const s = sport(r["Activity Type"]);
  let d = num(r.Distance);
  // Garmin exports miles; pool swims come in yards
  const km = d == null ? 0 : s === "swim" ? d * 0.9144 / 1000 : d * 1.609344;
  const title = r.Title || r["Activity Type"];
  const generic = new RegExp(`^(${r["Activity Type"]}|Run|Running)$`, "i").test(title);
  return {
    id: i + 1, n: generic ? (s === "other" ? r["Activity Type"] : null) : title, s, d: r.Date.replace(" ", "T"),
    km: +km.toFixed(2), mt: secs(r["Moving Time"]) ?? secs(r.Time), et: secs(r["Elapsed Time"]) ?? secs(r.Time),
    el: Math.round((num(r["Total Ascent"]) || 0) * 0.3048), hr: num(r["Avg HR"]), mx: num(r["Max HR"]),
    cad: num(r["Avg Run Cadence"]) ?? (s === "run" ? num(r["Avg Bike Cadence"]) : null),
    w: num(r["Avg Power"]), cal: num(r.Calories), te: num(r["Aerobic TE"]),
    city: place(title) || (s !== "swim" && s !== "other" ? cfg.home : null), in: s === "swim" || s === "other",
  };
}).map((a) => ({ ...a, ll: a.city && cfg.places?.[a.city] ? cfg.places[a.city].slice(0, 2) : null })).filter((a) => a.mt);

// The Strava training list (data/strava-training.tsv) is the source of truth: every activity with its link.
// Start hour, place and treadmill flag come from data/strava-activities.json (read from the app) when the name and day match.
const { dedupe } = await import("../site/strava-parse.js");
const SP = { run: "run", "trail run": "run", ride: "ride", swim: "swim", walk: "walk", hike: "walk", "weight training": "strength", workout: "other", yoga: "other" };
const T = (x) => x?.split(":").reduce((a, b) => a * 60 + +b, 0);
const llOf = (c) => (c && cfg.places?.[c] ? cfg.places[c].slice(0, 2) : null);
const sv = JSON.parse(readFileSync("data/strava-activities.json", "utf8"));
const list = dedupe(readFileSync("data/strava-training.tsv", "utf8").trim().split("\n").map((l) => {
  const [sp, date, n, id, t, km, el] = l.split("\t"); const [m, d, y] = date.split("/");
  const day = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  return { id: +id, url: `https://www.strava.com/activities/${id}`, n, s: SP[sp.toLowerCase()] || "other", day, d: `${day}T12:00`, km: +km, mt: T(t), et: T(t), el: +el, src: "Strava" };
}));
const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
for (const a of list) {
  const m = sv.acts.find((v) => v.d.slice(0, 10) === a.day && (norm(v.n) === norm(a.n) || (v.s === a.s && Math.abs((v.km || 0) - a.km) < 0.1)));
  const g = acts.find((x) => x.d.slice(0, 10) === a.day && x.s === a.s && Math.abs(x.km - a.km) < Math.max(0.3, a.km * 0.08));
  if (m) { a.d = m.d; if (m.city) a.city = m.city; if (m.in) a.in = true; if (m.hr) a.hr = m.hr; if (m.cal) a.cal = m.cal; }
  if (g) { for (const k of ["hr", "mx", "cal", "cad", "te"]) if (g[k] != null && a[k] == null) a[k] = g[k]; if (!m) a.d = g.d; if (!a.city && g.city) a.city = g.city; }
  a.ll = llOf(a.city);
  delete a.day;
}
const used = new Set();
for (const a of list) { const i = acts.findIndex((x, k) => !used.has(k) && x.d.slice(0, 10) === a.d.slice(0, 10) && x.s === a.s && Math.abs(x.km - a.km) < Math.max(0.3, a.km * 0.08)); if (i >= 0) used.add(i); }
const garminOnly = acts.filter((x, k) => !used.has(k) && x.d < "2026-12-23" && !list.some((a) => a.d.slice(0, 10) === x.d.slice(0, 10) && a.s === x.s));
acts.splice(0, acts.length, ...list, ...garminOnly);
acts.sort((a, b) => a.d.localeCompare(b.d));
attachGpx(acts);
writeFileSync("site/data.json", JSON.stringify({ updated: new Date().toISOString(), source: "Strava + Garmin", athlete: { name: cfg.name }, cfg, strava: sv.profile, synced: process.env.SYNCED_AT || statSync("data/strava-training.tsv").mtime.toISOString(), acts }));
console.log(`${acts.length} activities from ${file} -> site/data.json`);
