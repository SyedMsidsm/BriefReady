// Cloudflare Turnstile, the browser half. People normally see nothing.
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const WAIT_MS = 15_000;
export const BOX_WAITING =
  "Tick the box at the bottom right to show you're a person. If you don't, we carry on in 15 seconds, with a lower daily limit.";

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

/**
 * A one-use token for one AI request, or undefined if the check is off, couldn't run or took
 * over 15 s. `onBox` is called if Cloudflare is waiting for the person to tick its box.
 */
export async function botToken(onBox: () => void): Promise<string | undefined> {
  if (!SITE_KEY) return undefined;
  return new Promise((resolve) => {
    let holder: HTMLElement | undefined;
    let id = "";
    let finished = false;
    const done = (token?: string) => {
      finished = true;
      clearTimeout(timer);
      if (id) turnstile()?.remove(id);
      holder?.remove();
      resolve(token);
    };
    // Covers the script download too, which can hang without failing.
    let timer = setTimeout(done, WAIT_MS);
    load().then(
      () => {
        if (finished) return;
        // Visible only if Cloudflare asks the person to tick a box.
        holder = document.body.appendChild(document.createElement("div"));
        holder.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:50";
        id = turnstile()!.render(holder, {
          sitekey: SITE_KEY,
          appearance: "interaction-only",
          callback: done,
          "error-callback": () => done(),
          // The box is showing: allow 15 s from now to notice it and tick it.
          "before-interactive-callback": () => {
            clearTimeout(timer);
            timer = setTimeout(done, WAIT_MS);
            onBox();
          },
        });
      },
      () => done(),
    );
  });
}
