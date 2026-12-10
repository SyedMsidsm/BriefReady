// Cloudflare Turnstile, the server half: is this a person rather than a script?
// Off until both Turnstile variables are set.
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function isHuman(token: string | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return true;
  if (!token) return false;
  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(5000),
    });
    return ((await response.json()) as { success?: boolean }).success === true;
  } catch {
    // Cloudflare being unreachable must not lock people out; the rate limit still applies.
    console.error("turnstile: unavailable");
    return true;
  }
}
