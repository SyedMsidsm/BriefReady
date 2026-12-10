// Adaption's OpenAI-compatible API. Server only: reads the API key.
import { z } from "zod";
import { modelOutput, type ModelOutput } from "../schema";
import { SYSTEM_PROMPT, userPrompt } from "./prompt";

const ENDPOINT = "https://api.prod.adaptionlabs.ai/api/v1/chat/completions";

export const adaptionModel = () => process.env.ADAPTION_MODEL || "qwen3.5-397b";

async function complete(messages: { role: string; content: string }[]): Promise<string> {
  const key = process.env.ADAPTION_API_KEY;
  if (!key) throw new Error("ADAPTION_API_KEY is not set");

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(25_000),
    body: JSON.stringify({
      model: adaptionModel(),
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
  return data?.choices?.[0]?.message?.content ?? "";
}

function parse(answer: string) {
  // Some models wrap the JSON in a code fence or add a sentence around it.
  const json = answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1);
  try {
    return modelOutput.safeParse(JSON.parse(json));
  } catch {
    return modelOutput.safeParse(undefined);
  }
}

/** One retry if the answer doesn't match the schema, telling the model what was wrong. */
export async function extract(maskedText: string): Promise<{ output: ModelOutput; retries: number }> {
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userPrompt(maskedText) },
  ];
  const first = parse(await complete(messages));
  if (first.success) return { output: first.data, retries: 0 };

  const correction = `Your last answer was invalid:\n${z.prettifyError(first.error)}\nReply with valid JSON only.`;
  const second = parse(await complete([...messages, { role: "user", content: correction }]));
  if (second.success) return { output: second.data, retries: 1 };

  throw new Error("Adaption gave invalid output twice");
}
