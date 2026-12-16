import { afterEach, beforeEach, expect, test, vi } from "vitest";

type Options = Record<string, (token?: string) => void>;
let options: Options;

/** A browser with just enough of a page for the bot check. */
function page(scriptLoads = true) {
  const element = () => ({ style: {}, remove: () => {} });
  const window: { turnstile?: unknown } = {};
  if (scriptLoads)
    window.turnstile = { render: (_: unknown, given: Options) => ((options = given), "id"), remove: () => {} };
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", { createElement: element, head: { append: () => {} }, body: { appendChild: element } });
}

async function start(onBox = vi.fn()) {
  vi.resetModules();
  const { botToken } = await import("../../src/lib/bot-token");
  const result = vi.fn();
  botToken(onBox).then(result);
  await vi.advanceTimersByTimeAsync(0);
  return result;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "test-site");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("passes the token on", async () => {
  page();
  const result = await start();
  options.callback("token");
  await vi.advanceTimersByTimeAsync(0);
  expect(result).toHaveBeenCalledWith("token");
});

test("says when a box is waiting, and gives up 15 s later", async () => {
  page();
  const onBox = vi.fn();
  const result = await start(onBox);
  options["before-interactive-callback"]();
  expect(onBox).toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(14_999);
  expect(result).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(result).toHaveBeenCalledWith(undefined);
});

test("gives up after 15 s when the script never loads", async () => {
  page(false);
  const result = await start();
  await vi.advanceTimersByTimeAsync(15_000);
  expect(result).toHaveBeenCalledWith(undefined);
});
