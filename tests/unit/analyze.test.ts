import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { POST } from "../../src/app/api/analyze/route";

const text = "We need a modern booking website. Budget is $2000.";
const answer = (quote: string) =>
  JSON.stringify({
    projectType: "website",
    items: [{ decision: "budget", label: "confirmed", summary: "Budget $2000", quote, reason: "Stated" }],
  });

/** Fakes the AI provider: one reply per call. */
function aiReplies(...contents: string[]) {
  const fetch = vi.fn();
  for (const content of contents)
    fetch.mockResolvedValueOnce(Response.json({ choices: [{ message: { content } }] }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const call = (body: unknown = { text }, origin = "https://briefready.test") =>
  POST(
    new Request("https://briefready.test/api/analyze", {
      method: "POST",
      headers: { origin, host: "briefready.test", "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.stubEnv("ADAPTION_API_KEY", "test-key");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/analyze", () => {
  test("labels a verified quote and flags vague words", async () => {
    aiReplies(answer("Budget is $2000"));
    const result = await (await call()).json();
    expect(result.items[0]).toMatchObject({ label: "confirmed", quote: { text: "Budget is $2000" } });
    expect(result.vague[0].term).toBe("modern");
    expect(result.meta).toMatchObject({ aiUsed: true, quotesChecked: 1, downgraded: 0, retries: 0 });
  });

  test("downgrades a quote the AI made up", async () => {
    aiReplies(answer("Budget is $9000"));
    const result = await (await call()).json();
    expect(result.items[0].label).toBe("missing");
    expect(result.meta.downgraded).toBe(1);
  });

  test("retries once after invalid output", async () => {
    const fetch = aiReplies("Sorry, here you go", "```json\n" + answer("Budget is $2000") + "\n```");
    const result = await (await call()).json();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(result.meta).toMatchObject({ aiUsed: true, retries: 1 });
  });

  const modelsAsked = (fetch: ReturnType<typeof vi.fn>) =>
    fetch.mock.calls.map(([, init]) => JSON.parse(init.body).model);

  test.each([
    ["errors", () => Promise.resolve(new Response("", { status: 500 }))],
    ["times out", () => Promise.reject(new DOMException("Timed out", "TimeoutError"))],
  ])("uses the backup model when the main one %s", async (_name, failure) => {
    const fetch = vi
      .fn()
      .mockImplementationOnce(failure)
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: answer("Budget is $2000") } }] }));
    vi.stubGlobal("fetch", fetch);
    vi.stubEnv("ADAPTION_MODEL", "main-model");
    vi.stubEnv("ADAPTION_FALLBACK_MODEL", "backup-model");

    const result = await (await call()).json();
    expect(modelsAsked(fetch)).toEqual(["main-model", "backup-model"]);
    expect(result.meta).toMatchObject({ aiUsed: true, model: "backup-model" });
    expect(result.items[0].label).toBe("confirmed");
  });

  test("uses the backup model after the main one gives invalid output twice", async () => {
    const fetch = aiReplies("nope", "{}", answer("Budget is $2000"));
    vi.stubEnv("ADAPTION_MODEL", "main-model");
    vi.stubEnv("ADAPTION_FALLBACK_MODEL", "backup-model");

    const result = await (await call()).json();
    expect(modelsAsked(fetch)).toEqual(["main-model", "main-model", "backup-model"]);
    expect(result.meta.model).toBe("backup-model");
  });

  test.each([
    ["both models give invalid output", () => aiReplies("nope", "{}", "nope", "{}")],
    ["a provider error",() => vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 500 })))],
    ["no API key", () => vi.stubEnv("ADAPTION_API_KEY", "")],
  ])("still returns the rule check after %s", async (_name, arrange) => {
    arrange();
    const response = await call();
    const result = await response.json();
    expect(response.status).toBe(200);
    expect(result.meta.aiUsed).toBe(false);
    // The checklist and questions still work without the AI; nothing is claimed as known.
    expect(new Set(result.items.map((i: { label: string }) => i.label))).toEqual(new Set(["missing"]));
    expect(result.questions.length).toBeGreaterThan(5);
    expect(result.brief).toEqual({});
    expect(result.vague[0].term).toBe("modern");
  });

  test("refuses other websites and bad input without calling the AI", async () => {
    const fetch = aiReplies();
    expect((await call({ text }, "https://evil.test")).status).toBe(403);
    expect((await call({ text }, "null")).status).toBe(403);
    expect((await call({ text: "too short" })).status).toBe(400);
    expect((await call({ text: "a".repeat(15_001) })).status).toBe(400);
    expect((await call({ text: "a".repeat(70_000) })).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
});
