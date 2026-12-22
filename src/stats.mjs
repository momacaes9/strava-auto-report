// Turns raw Strava activities into numbers the report can lean on.

/** Titles Strava makes up ("Morning Run", "Corrida da tarde"...). Only these get replaced. */
const DEFAULT = /^(morning|lunch|afternoon|evening|night)\s+(run|ride|swim|walk|hike|weight training|workout|yoga|e-bike ride|virtual ride|virtual run)$|^(corrida|pedal|treino|natação|caminhada|musculação|trilha|pedalada|treinamento|treino de peso)\s+(matinal|da manhã|da tarde|noturn[oa]|da noite|no almoço|na hora do almoço|vespertin[oa])$/i;
export const isDefaultTitle = (name = "") => DEFAULT.test(name.trim());

export const SPORT = (t = "") =>
  /swim/i.test(t) ? "swim" : /ride|bike|cycl/i.test(t) ? "ride" : /run/i.test(t) ? "run" : /weight|strength|crossfit/i.test(t) ? "strength" : "other";

const pace = (a) => (a.distance > 0 ? a.moving_time / (a.distance / 1000) : null); // s per km
const mmss = (s) => (s == null ? null : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);
const rank = (v, arr, higherBetter = true) => {
  const xs = arr.filter((x) => x != null);
  if (v == null || xs.length < 3) return null;
  const better = xs.filter((x) => (higherBetter ? x < v : x > v)).length;
  return Math.round((better / xs.length) * 100); // percentile vs. history
};

/** Compact summary of one activity (detail object) against the athlete's recent history. */
export function compare(act, history) {
  const sport = SPORT(act.sport_type || act.type);
  const same = history.filter((h) => h.id !== act.id && SPORT(h.sport_type || h.type) === sport);
  const day = new Date(act.start_date);
  const inDays = (d) => history.filter((h) => day - new Date(h.start_date) < d * 864e5 && new Date(h.start_date) <= day);
  const hours = (xs) => +(xs.reduce((s, h) => s + h.moving_time, 0) / 3600).toFixed(1);
  const week = inDays(7), month = inDays(28);
  const laps = (act.laps || []).slice(0, 30).map((l) => ({
    km: +(l.distance / 1000).toFixed(2), time: mmss(l.moving_time), hr: l.average_heartrate ? Math.round(l.average_heartrate) : undefined,
    watts: l.average_watts ? Math.round(l.average_watts) : undefined,
  }));
  const splits = (act.splits_metric || []).slice(0, 50).map((s) => mmss(s.moving_time / (s.distance / 1000 || 1)));
  return {
    sport,
    stravaType: act.sport_type || act.type,
    date: act.start_date_local,
    km: +(act.distance / 1000).toFixed(2),
    movingTime: mmss(act.moving_time),
    elevationM: Math.round(act.total_elevation_gain || 0),
    pacePerKm: sport === "run" ? mmss(pace(act)) : undefined,
    pacePer100m: sport === "swim" && act.distance ? mmss(act.moving_time / (act.distance / 100)) : undefined,
    kmh: sport === "ride" ? +((act.distance / act.moving_time) * 3.6).toFixed(1) : undefined,
    avgHr: act.average_heartrate ? Math.round(act.average_heartrate) : undefined,
    maxHr: act.max_heartrate ? Math.round(act.max_heartrate) : undefined,
    avgWatts: act.average_watts ? Math.round(act.average_watts) : undefined,
    normWatts: act.weighted_average_watts,
    kj: act.kilojoules ? Math.round(act.kilojoules) : undefined,
    sufferScore: act.suffer_score ?? undefined,
    indoor: !!(act.trainer || /virtual/i.test(act.sport_type || "")),
    city: act.location_city || undefined,
    laps: laps.length > 1 ? laps : undefined,
    kmSplits: splits.length > 1 ? splits : undefined,
    vsHistory: {
      sameSportSessions: same.length,
      distancePercentile: rank(act.distance, same.map((h) => h.distance)),
      durationPercentile: rank(act.moving_time, same.map((h) => h.moving_time)),
      pacePercentile: sport === "run" ? rank(pace(act), same.map(pace), false) : undefined,
      powerPercentile: act.average_watts ? rank(act.average_watts, same.map((h) => h.average_watts)) : undefined,
      longestEverInWindow: same.length > 2 && act.distance > Math.max(...same.map((h) => h.distance)),
    },
    load: {
      hoursLast7d: hours(week),
      hoursLast28dAvgPerWeek: +(hours(month) / 4).toFixed(1),
      sessionsLast7d: week.length,
      rampVsMonth: hours(month) ? +((hours(week) / (hours(month) / 4)) * 100 - 100).toFixed(0) + "%" : undefined,
    },
  };
}
