// Adaption's OpenAI-compatible API. Server only: reads the API key.
import { z } from "zod";
import { modelOutput, type ModelOutput } from "../schema";
import { SYSTEM_PROMPT, userPrompt } from "./prompt";

const ENDPOINT = "https://api.prod.adaptionlabs.ai/api/v1/chat/completions";

const CALL_LIMIT_MS = 12_000;
const TOTAL_LIMIT_MS = 40_000; // three models; the route is cut off at 60 s

/** The main model, then two backups from other families: chosen in docs/model-bakeoff.md. */
export const adaptionModels = () => [
  ...new Set([
    process.env.ADAPTION_MODEL || "gemma-4-26b-a4b-it",
    process.env.ADAPTION_FALLBACK_MODEL || "glm-5.2",
    "qwen3.8-27b",
  ]),
];

type Message = { role: string; content: string };

async function complete(model: string, messages: Message[], deadline: number): Promise<string> {
  const key = process.env.ADAPTION_API_KEY;
  if (!key) throw new Error("ADAPTION_API_KEY is not set");
  const timeLeft = deadline - Date.now();
  if (timeLeft <= 0) throw new Error("Out of time");

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(Math.min(CALL_LIMIT_MS, timeLeft)),
    body: JSON.stringify({
      model,
      messages,
      temperature: 0,
      max_tokens: 2000,
      reasoning_effort: "none", // thinking would eat the output limit and the time limit
      response_format: {
        type: "json_schema",
        json_schema: { name: "analysis", schema: z.toJSONSchema(modelOutput) },
      },
    }),
  });
  if (!response.ok) throw new Error(`Adaption answered ${response.status}`);

  const data = await response.json().catch(() => null);
  if (data?.choices?.[0]?.finish_reason === "length")
    console.error("analyze: AI answer was cut off at the output limit");
  return data?.choices?.[0]?.message?.content ?? "";
}

/** One over-long field must not cost the whole answer. A quote cut at a word is still the client's words. */
function shorten(data: { items?: unknown }) {
  for (const item of Array.isArray(data?.items) ? data.items : []) {
    if (typeof item?.summary === "string") item.summary = item.summary.slice(0, 140);
    if (typeof item?.quote === "string" && item.quote.length > 300)
      item.quote = item.quote.slice(0, 301).replace(/\s+\S*$/, "").slice(0, 300);
  }
  return data;
}

function parse(answer: string) {
  // Some models wrap the JSON in a code fence or add a sentence around it.
  const json = answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1);
  try {
    return modelOutput.safeParse(shorten(JSON.parse(json)));
  } catch {
    return modelOutput.safeParse(undefined);
  }
}

/** One retry if the answer doesn't match the schema, telling the model what was wrong. */
export async function extract(
  maskedText: string,
  model: string,
  deadline = Date.now() + TOTAL_LIMIT_MS,
): Promise<{ output: ModelOutput; retries: number }> {
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userPrompt(maskedText) },
  ];
  const first = parse(await complete(model, messages, deadline));
  if (first.success) return { output: first.data, retries: 0 };
  // Field names and error codes only: never the client's text.
  const problems = first.error.issues.slice(0, 3).map((i) => `${i.path.join(".") || "answer"} ${i.code}`);
  console.error(`analyze: invalid AI output, retrying (${problems.join(", ")})`);

  const correction = `Your last answer was invalid:\n${z.prettifyError(first.error)}\nReply with valid JSON only.`;
  const second = parse(await complete(model, [...messages, { role: "user", content: correction }], deadline));
  if (second.success) return { output: second.data, retries: 1 };

  throw new Error("Adaption gave invalid output twice");
}

/**
 * Tries each model in turn within one time budget. If none answers: "busy" when the provider
 * limited us (waiting helps), otherwise null.
 */
export async function extractWithFallback(maskedText: string) {
  const deadline = Date.now() + TOTAL_LIMIT_MS;
  let busy = false;
  for (const model of adaptionModels()) {
    try {
      return { ...(await extract(maskedText, model, deadline)), model };
    } catch (error) {
      // Never log the request text.
      console.error(`analyze: ${model} failed: ${(error as Error).message}`);
      busy ||= (error as Error).message.endsWith("429");
    }
  }
  return busy ? ("busy" as const) : null;
}
