import { z } from "zod";
import { assemble } from "../../../lib/assemble";
import { adaptionModels, extractWithFallback } from "../../../lib/llm/adaption";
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

  const ai = await extractWithFallback(text);
  const aiItems = ai ? verifyItems(text, ai.output.items) : null;
  const projectType = ai?.output.projectType ?? "general";
  const vague = detectVague(text);
  const latencyMs = Date.now() - started;
  const model = ai?.model ?? adaptionModels()[0];
  console.log(`analyze: ${text.length} chars, ${latencyMs} ms, ${ai ? model : "no AI"}`);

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
      cached: false,
      quotesChecked: aiItems?.length ?? 0,
      downgraded: aiItems?.filter((item) => item.rejectedQuote !== undefined).length ?? 0,
      retries: ai?.retries ?? 0,
      promptVersion: PROMPT_VERSION,
    },
  };
  return Response.json(analysis);
}
