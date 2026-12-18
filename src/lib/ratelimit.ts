// Shared limits on AI calls, so a public link can't drain the credits (SPEC section 10).
// Off until the two Upstash variables are set.
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export const PER_PERSON_PER_HOUR = 100; // TEMPORARY for testing on 19 Dec: back to 40 afterwards
// So one person can't use up everyone's requests for the day.
const PER_PERSON_PER_DAY = 100;
// The bot check can't pass in every browser, so those still get a few.
export const UNVERIFIED_PER_DAY = 250; // TEMPORARY for testing on 19 Dec: back to 30 afterwards
const PER_DAY_DEFAULT = 300;

/**
 * When the caller may try again (a timestamp), or null if the AI call may go ahead.
 * `verified` is false when the bot check didn't pass: then there is only a small allowance,
 * and "blocked" if there is no working limiter to count it.
 */
export async function limitedUntil(ip: string, verified = true): Promise<number | "blocked" | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  const unchecked = verified ? null : "blocked";
  if (!url || !token) return unchecked;
  try {
    const redis = new Redis({ url, token });
    if (!verified) {
      const unverified = new Ratelimit({
        redis,
        limiter: Ratelimit.fixedWindow(UNVERIFIED_PER_DAY, "1 d"),
        prefix: "briefready:unverified",
      });
      const few = await unverified.limit(ip);
      // Upstash lets a request through when Redis is too slow, which counts as not working.
      if (few.reason === "timeout") return "blocked";
      if (!few.success) return few.reset;
    }

    const person = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(PER_PERSON_PER_HOUR, "1 h"),
      prefix: "briefready:person",
    });
    const own = await person.limit(ip);
    if (!own.success) return own.reset;

    const personToday = new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(PER_PERSON_PER_DAY, "1 d"),
      prefix: "briefready:person-day",
    });
    const today = await personToday.limit(ip);
    if (!today.success) return today.reset;

    // Empty means the default, but 0 means no AI requests at all.
    const set = process.env.DAILY_REQUEST_CAP?.trim();
    const dailyCap = set && Number.isFinite(Number(set)) ? Number(set) : PER_DAY_DEFAULT;
    const everyone = new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(dailyCap, "1 d"),
      prefix: "briefready:day",
    });
    const all = await everyone.limit("all");
    return all.success ? null : all.reset;
  } catch (error) {
    // A broken limiter must not take the app down; the provider's spending limit still holds.
    console.error(`ratelimit: unavailable (${error instanceof Error ? error.message : "unknown"})`);
    return unchecked;
  }
}
