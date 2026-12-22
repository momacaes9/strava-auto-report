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

attachGpx(acts);
writeFileSync("site/data.json", JSON.stringify({ updated: new Date().toISOString(), source: "Garmin", athlete: { name: cfg.name }, cfg, acts }));
console.log(`${acts.length} activities from ${file} -> site/data.json`);
