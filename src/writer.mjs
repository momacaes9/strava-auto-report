// Asks Claude for a creative title + smart report, in the athlete's own voice.
import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY
const MODEL = process.env.REPORT_MODEL || "claude-opus-5-6";
const STYLE = readFileSync(new URL("../STYLE.md", import.meta.url), "utf8");

const SYSTEM = `You write the title and description of a Strava activity for the athlete who did it, in their voice.

Two jobs in one short text:
1. Creative: a title that is specific to this session (not "Morning Run"), playful or punchy, never cringe. Max 60 characters, emoji allowed at most one.
2. Smart report: 2 to 5 short lines that read the numbers like a good coach would. Say what kind of session it was, what stood out compared with the athlete's own history (percentiles, laps, splits, pacing drift, HR vs effort, load this week vs the month), and one forward-looking note (recover, keep it easy tomorrow, good sign for the race...). Only claim what the data shows; if a number is missing, don't mention it. Never invent PRs, injuries, feelings or company.

Write in the language the athlete uses in their examples (default Brazilian Portuguese). Plain text, line breaks allowed, no hashtags, no markdown, under 600 characters. End the description with the line "🤖 auto-report".

Style guide from the athlete:
${STYLE}`;

const schema = {
  type: "object",
  properties: { title: { type: "string" }, description: { type: "string" } },
  required: ["title", "description"],
  additionalProperties: false,
};

/** examples: the athlete's own past titles/descriptions, used as the pattern to imitate. */
export async function write(summary, examples) {
  const ex = examples.length
    ? examples.map((e, i) => `Example ${i + 1}\nTitle: ${e.name}\nDescription: ${e.description}`).join("\n\n")
    : "(no past examples yet: follow the style guide)";
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: { type: "json_schema", schema } },
    system: SYSTEM,
    messages: [{
      role: "user",
      content: `The athlete's own recent titles and descriptions (match this pattern):\n\n${ex}\n\nToday's activity, as data:\n${JSON.stringify(summary, null, 1)}`,
    }],
  });
  if (res.stop_reason !== "end_turn") throw new Error(`Claude stopped with ${res.stop_reason}`);
  const text = res.content.find((b) => b.type === "text")?.text;
  const out = JSON.parse(text);
  return { title: out.title.slice(0, 80), description: out.description.slice(0, 1500) };
}
