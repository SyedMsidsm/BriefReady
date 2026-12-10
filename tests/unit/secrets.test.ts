import { expect, test } from "vitest";
import { findLeaks } from "../../scripts/check-secrets";

const key = "adp-test-0123456789abcdef";
const file = (content: string) => [{ name: "chunk.js", content }];

test("clean build", () => {
  expect(findLeaks({ ADAPTION_API_KEY: key, NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAAAAAAexample" }, file("hello"))).toEqual([]);
});

test("a key in the browser code is caught, without printing it", () => {
  const [leak] = findLeaks({ ADAPTION_API_KEY: key }, file(`const k="${key}"`));
  expect(leak).toBe("a key is inside chunk.js");
});

test.each([
  { NEXT_PUBLIC_TURNSTILE_SECRET_KEY: "abc" },
  { ADAPTION_API_KEY: key, NEXT_PUBLIC_MODEL: key },
])("a secret in a public variable is caught: %o", (env) => {
  expect(findLeaks(env, [])).toHaveLength(1);
});
