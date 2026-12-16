import { z } from "zod";
import { assemble } from "../../../lib/assemble";
import { cachedExample } from "../../../lib/example-cache";
import { adaptionModels, extractWithFallback } from "../../../lib/llm/adaption";
import { PROMPT_VERSION } from "../../../lib/llm/prompt";
import { CONTROL_CHARS } from "../../../lib/mask";
import { limitedUntil } from "../../../lib/ratelimit";
import type { Analysis } from "../../../lib/schema";
import { isHuman } from "../../../lib/turnstile";
import { detectVague } from "../../../lib/vague/detect";
import { verifyItems } from "../../../lib/verify/quote";

export const maxDuration = 60;

const MAX_BODY_BYTES = 64 * 1024;
const requestBody = z.object({
  text: z.string().min(20).max(15_000),
  token: z.string().max(4000).optional(), // from the bot check
});

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** Stops other websites from spending our AI credits. */
function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !!origin && URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

/** Asks the AI, unless a limit says no (a lower one if the bot check fails). Then `notice` tells the user why. */
async function askAI(text: string, token: string | undefined, request: Request) {
  // Vercel sets this header itself, so a caller can't fake it.
  const ip = request.headers.get("x-real-ip") ?? "unknown";
  const human = await isHuman(token, ip);
  const retryAt = await limitedUntil(ip, human);
  const unchecked = "We couldn't confirm you're a person. Reload the page and try again.";
  if (retryAt === "blocked") return { ai: null, notice: unchecked };
  if (retryAt) {
    const minutes = Math.max(1, Math.ceil((retryAt - Date.now()) / 60_000));
    const wait = minutes > 60 ? `${Math.ceil(minutes / 60)} hours` : `${minutes} min`;
    const limit = `The usage limit has been reached. Try again in ${wait}. The examples still work.`;
    return { ai: null, notice: human ? limit : `We couldn't confirm you're a person, so the limit is lower. ${limit}` };
  }
  const ai = await extractWithFallback(text);
  if (ai === "busy")
    return { ai: null, notice: "The AI is busy right now. Try again in a minute. The examples still work." };
  return { ai, notice: undefined };
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return refuse(403, "Wrong origin");
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return refuse(403, "Send JSON");

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return refuse(403, "Request too large");

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return refuse(400, "Invalid JSON");
  }
  const parsed = requestBody.safeParse(body);
  if (!parsed.success) return refuse(400, "The request must be 20 to 15,000 characters");

  // The browser already does this; a caller that isn't our page may not.
  const text = parsed.data.text.replace(CONTROL_CHARS, "");
  const started = Date.now();

  const cached = cachedExample(text);
  const { ai, notice } = cached ? { ai: cached, notice: undefined } : await askAI(text, parsed.data.token, request);
  const aiItems = ai ? verifyItems(text, ai.output.items) : null;
  const projectType = ai?.output.projectType ?? "general";
  const vague = detectVague(text);
  const latencyMs = Date.now() - started;
  const model = ai?.model ?? adaptionModels()[0];
  console.log(`analyze: ${text.length} chars, ${latencyMs} ms, ${cached ? "saved example" : ai ? model : "no AI"}`);

  const analysis: Analysis = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    projectType,
    maskedText: text,
    vague,
    ...assemble(projectType, aiItems, vague),
    conflicts: [],
    meta: {
      provider: "adaption",
      model,
      latencyMs,
      aiUsed: ai !== null,
      cached: cached !== null,
      notice,
      quotesChecked: aiItems?.length ?? 0,
      downgraded: aiItems?.filter((item) => item.rejectedQuote !== undefined).length ?? 0,
      retries: ai?.retries ?? 0,
      promptVersion: PROMPT_VERSION,
    },
  };
  return Response.json(analysis);
}
