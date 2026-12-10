// Cloudflare Turnstile, the browser half. People normally see nothing.
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const WAIT_MS = 15_000;
const TICK_MS = 60_000;

interface Turnstile {
  render(holder: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
}
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

function load() {
  if (turnstile()) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove(); // so the next try loads it again
      reject();
    };
    document.head.append(script);
  });
}

/** A one-use token for one AI request, or undefined if the check is off or couldn't run. */
export async function botToken(): Promise<string | undefined> {
  if (!SITE_KEY) return undefined;
  try {
    await load();
  } catch {
    return undefined;
  }
  return new Promise((resolve) => {
    // Visible only if Cloudflare asks the person to tick a box.
    const holder = document.body.appendChild(document.createElement("div"));
    holder.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:50";
    let id = "";
    const done = (token?: string) => {
      clearTimeout(timer);
      if (id) turnstile()?.remove(id);
      holder.remove();
      resolve(token);
    };
    let timer = setTimeout(done, WAIT_MS);
    id = turnstile()!.render(holder, {
      sitekey: SITE_KEY,
      appearance: "interaction-only",
      callback: done,
      "error-callback": () => done(),
      // The box is showing: give the person time to notice it and tick it.
      "before-interactive-callback": () => {
        clearTimeout(timer);
        timer = setTimeout(done, TICK_MS);
      },
    });
  });
}
