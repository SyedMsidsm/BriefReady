import { z } from "zod";
import { adaptionModel, extract } from "../../../lib/llm/adaption";
import { PROMPT_VERSION } from "../../../lib/llm/prompt";
import type { Analysis } from "../../../lib/schema";
import { detectVague } from "../../../lib/vague/detect";
import { verifyItems } from "../../../lib/verify/quote";

export const maxDuration = 60;

const MAX_BODY_BYTES = 64 * 1024;
const requestBody = z.object({ text: z.string().min(20).max(15_000) });

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** Stops other websites from spending our AI credits. Rate limits come in Part 8. */
function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !!origin && URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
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

  // Strip control characters, keeping tabs and line breaks.
  const text = parsed.data.text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  const started = Date.now();

  let ai: Awaited<ReturnType<typeof extract>> | null = null;
  try {
    ai = await extract(text);
  } catch (error) {
    // Never log the request text.
    console.error(`analyze: AI unavailable: ${(error as Error).message}`);
  }
  const items = ai ? verifyItems(text, ai.output.items) : [];
  const latencyMs = Date.now() - started;
  console.log(`analyze: ${text.length} chars, ${latencyMs} ms, ${adaptionModel()}`);

  const analysis: Analysis = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    projectType: ai?.output.projectType ?? "general",
    maskedText: text,
    items,
    vague: detectVague(text),
    brief: {},
    deliverables: [],
    questions: [],
    conflicts: [],
    meta: {
      provider: "adaption",
      model: adaptionModel(),
      latencyMs,
      aiUsed: ai !== null,
      cached: false,
      quotesChecked: items.length,
      downgraded: items.filter((item) => item.rejectedQuote !== undefined).length,
      retries: ai?.retries ?? 0,
      promptVersion: PROMPT_VERSION,
    },
  };
  return Response.json(analysis);
}
