// Turns a Garmin Connect "Activities.csv" export into site/data.json.
// Usage: node scripts/garmin-import.mjs data/garmin-activities.csv
import { readFileSync, writeFileSync } from "node:fs";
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

// Strava wins over Garmin: same sport within 2 h -> take Strava's name, distance and time.
const sv = JSON.parse(readFileSync("data/strava-activities.json", "utf8"));
const T = (x) => x?.split(":").reduce((a, b) => a * 60 + +b, 0);
const llOf = (c) => (c && cfg.places?.[c] ? cfg.places[c].slice(0, 2) : null);
let next = 1000;
for (const m of sv.acts) {
  const t = Date.parse(m.d), hit = acts.find((a) => a.s === m.s && Math.abs(Date.parse(a.d) - t) < 2 * 3600e3);
  const f = { n: m.n, s: m.s, src: "Strava", ...(m.km != null && { km: m.km }), ...(m.t && { mt: T(m.t) }), ...(m.cal && { cal: m.cal }), ...(m.hr && { hr: m.hr }), ...(m.note && { note: m.note }), ...(m.in && { in: true }), ...(m.city && { city: m.city, ll: llOf(m.city) }), ...(m.n && { n: m.n }) };
  if (hit) { Object.assign(hit, f); if (hit.et < hit.mt) hit.et = hit.mt; }
  else if (f.mt) acts.push({ id: next++, d: m.d, km: 0, el: 0, hr: null, ...f, et: f.mt, ll: f.ll ?? llOf(m.city) });
}
acts.sort((a, b) => a.d.localeCompare(b.d));
attachGpx(acts);
writeFileSync("site/data.json", JSON.stringify({ updated: new Date().toISOString(), source: "Strava + Garmin", athlete: { name: cfg.name }, cfg, strava: sv.profile, acts }));
console.log(`${acts.length} activities from ${file} -> site/data.json`);
