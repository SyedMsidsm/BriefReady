// Shared limits on AI calls, so a public link can't drain the credits (SPEC section 10).
// Off until the two Upstash variables are set.
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const PER_PERSON_PER_HOUR = 20;
// So one person can't use up everyone's requests for the day.
const PER_PERSON_PER_DAY = 40;
const PER_DAY_DEFAULT = 300;

/** When the caller may try again (a timestamp), or null if the AI call may go ahead. */
export async function limitedUntil(ip: string): Promise<number | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const redis = new Redis({ url, token });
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
    return null;
  }
}
