import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, isDefaultTitle } from "../src/stats.mjs";

test("only Strava-made titles are replaced", () => {
  for (const t of ["Morning Run", "Evening Ride", "Corrida da tarde", "Pedal matinal"]) assert.ok(isDefaultTitle(t), t);
  for (const t of ["Longão 30k", "Tiros 6x800", "Morning Run com a galera"]) assert.ok(!isDefaultTitle(t), t);
});

test("compare ranks a run against history", () => {
  const d = (n) => new Date(Date.UTC(2026, 11, n)).toISOString();
  const hist = [5, 8, 10, 6, 12].map((km, i) => ({ id: i, type: "Run", distance: km * 1000, moving_time: km * 330, start_date: d(10 + i) }));
  const act = { id: 99, type: "Run", distance: 21100, moving_time: 21100 * 0.3, start_date: d(16), start_date_local: d(16), total_elevation_gain: 80, average_heartrate: 151.4 };
  const s = compare(act, [...hist, act]);
  assert.equal(s.km, 21.1);
  assert.equal(s.pacePerKm, "5:00");
  assert.equal(s.vsHistory.distancePercentile, 100);
  assert.equal(s.vsHistory.longestEverInWindow, true);
  assert.equal(s.avgHr, 151);
});
