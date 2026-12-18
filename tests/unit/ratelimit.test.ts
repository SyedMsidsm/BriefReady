import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { limitedUntil, PER_PERSON_PER_HOUR, UNVERIFIED_PER_DAY } from "../../src/lib/ratelimit";

/** A fake limiter: counts per prefix, and can fail the way Upstash does. */
const redis = vi.hoisted(() => ({
  used: new Map<string, number>(),
  mode: "ok" as "ok" | "throws" | "times out",
}));
vi.mock("@upstash/redis", () => ({ Redis: class {} }));
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = (max: number) => max;
    static fixedWindow = (max: number) => max;
    constructor(private options: { limiter: number; prefix: string }) {}
    async limit(id: string) {
      if (redis.mode === "throws") throw new Error("down");
      // Upstash lets a request through when Redis is too slow to answer.
      if (redis.mode === "times out") return { success: true, reset: 0, reason: "timeout" };
      const key = `${this.options.prefix}:${id}`;
      const used = (redis.used.get(key) ?? 0) + 1;
      redis.used.set(key, used);
      return { success: used <= this.options.limiter, reset: 1234 };
    }
  },
}));

const calls = async (n: number, verified?: boolean) => {
  const results = [];
  for (let i = 0; i < n; i++) results.push(await limitedUntil("1.2.3.4", verified));
  return results;
};

beforeEach(() => {
  redis.used.clear();
  redis.mode = "ok";
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
  vi.stubEnv("DAILY_REQUEST_CAP", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("an hourly limit for a person who passed the bot check", async () => {
  const results = await calls(PER_PERSON_PER_HOUR + 1);
  expect(results.slice(0, PER_PERSON_PER_HOUR).every((r) => r === null)).toBe(true);
  expect(results[PER_PERSON_PER_HOUR]).toBe(1234);
});

test("100 a day for one person", async () => {
  redis.used.set("briefready:person-day:1.2.3.4", 99);
  expect(await calls(2)).toEqual([null, 1234]);
});

describe("without a passed bot check", () => {
  test("a small number a day, then the limit", async () => {
    redis.used.set("briefready:unverified:1.2.3.4", UNVERIFIED_PER_DAY - 1);
    expect(await calls(2, false)).toEqual([null, 1234]);
  });

  test("they count towards the daily cap for everyone", async () => {
    vi.stubEnv("DAILY_REQUEST_CAP", "1");
    expect(await calls(2, false)).toEqual([null, 1234]);
  });

  test.each(["throws", "times out"] as const)("nothing when the limiter %s", async (mode) => {
    redis.mode = mode;
    expect(await limitedUntil("1.2.3.4", false)).toBe("blocked");
    expect(await limitedUntil("1.2.3.4")).toBeNull();
  });

  test("nothing when there is no limiter", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    expect(await limitedUntil("1.2.3.4", false)).toBe("blocked");
    expect(await limitedUntil("1.2.3.4")).toBeNull();
  });
});
