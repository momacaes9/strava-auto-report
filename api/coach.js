// Editor-only coach: reads the latest workout against the athlete's history and the plan,
// and proposes concrete changes to the next two weeks of the schedule.
import Anthropic from "@anthropic-ai/sdk";
import { isEditor } from "./_token.js";

const SPORTS = ["run", "ride", "swim", "strength", "walk", "other", "rest"];
const schema = {
  type: "object", additionalProperties: false, required: ["headline", "analysis", "compare", "adjustments"],
  properties: {
    headline: { type: "string" },
    analysis: { type: "string" },
    compare: { type: "array", items: { type: "object", additionalProperties: false, required: ["label", "value", "vs"], properties: { label: { type: "string" }, value: { type: "string" }, vs: { type: "string" } } } },
    adjustments: { type: "array", items: { type: "object", additionalProperties: false, required: ["date", "action", "s", "t", "min", "km", "why"],
      properties: { date: { type: "string" }, action: { type: "string", enum: ["add", "replace", "clear"] }, s: { type: "string", enum: SPORTS }, t: { type: "string" }, min: { type: "integer" }, km: { type: "number" }, why: { type: "string" } } } },
  },
};

export async function POST(request) {
  if (!(await isEditor(request))) return Response.json({ error: "locked" }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: "no_key" }, { status: 503 });
  const body = await request.json().catch(() => null);
  if (!body || JSON.stringify(body).length > 120000) return Response.json({ error: "bad_request" }, { status: 400 });
  const { acts = [], plan = {}, cfg = {}, today, lang = "en" } = body;
  const system = `You are a sharp, encouraging endurance coach for a young triathlete who started training in 2026.
Goal: ${JSON.stringify(cfg.goal)}. Races: ${JSON.stringify(cfg.races)}. HR zones (upper bounds Z1-Z4): ${JSON.stringify(cfg.hrZones)}.
Read the most recent workout against her own history: pace or speed, HR, distance and duration versus similar sessions, the last 4 weeks versus the 8 before, and how it fits the plan. Only claim what the numbers show.
Then propose small, concrete changes to the next 14 days of the schedule (from ${today}) that move her toward the next race and the 70.3: keep most running easy, progress the long run by at most ~10%/week, add swim/bike/strength where it fits, add rest after hard days. Use "replace" to overwrite a day's plan, "add" to append, "clear" to empty it. Dates are YYYY-MM-DD; km may be 0 for strength/rest; min is minutes.
Write in ${lang === "pt" ? "Brazilian Portuguese" : "English"}. headline: one line. analysis: 3-6 short sentences, plain text. compare: 3-5 items like {label:"Pace", value:"6:12/km", vs:"18 s/km faster than your easy average"}. At most 8 adjustments.`;
  try {
    const client = new Anthropic();
    const res = await client.beta.messages.create({
      model: process.env.COACH_MODEL || "claude-opus-5-6", max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema } },
      system,
      messages: [{ role: "user", content: `Workouts (newest last; d=start local, s=sport, km, mt=moving seconds, hr=avg bpm, in=indoor):\n${JSON.stringify(acts)}\n\nCurrent schedule by date:\n${JSON.stringify(plan)}` }],
    });
    const text = res.content.find((b) => b.type === "text")?.text;
    if (res.stop_reason !== "end_turn" || !text) return Response.json({ error: "coach_failed" }, { status: 502 });
    return Response.json(JSON.parse(text));
  } catch (e) {
    return Response.json({ error: "coach_failed", detail: String(e.message || e).slice(0, 200) }, { status: 502 });
  }
}
