import { expect, test } from "vitest";
import config from "../../next.config";

test("every route sends the security headers", async () => {
  const [rule] = await config.headers!();
  const headers = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));

  expect(rule.source).toBe("/:path*");
  expect(headers["Content-Security-Policy"]).toContain("default-src 'self'");
  expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
  expect(headers["Content-Security-Policy"]).not.toContain("unsafe-eval");
  expect(headers["X-Content-Type-Options"]).toBe("nosniff");
  expect(headers).toHaveProperty("Referrer-Policy");
  expect(headers).toHaveProperty("Permissions-Policy");
});
