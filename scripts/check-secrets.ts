// Runs after every build and fails it if a key could reach the browser (SPEC section 10).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SECRETS = ["ADAPTION_API_KEY", "UPSTASH_REDIS_REST_TOKEN", "TURNSTILE_SECRET_KEY"];
const KEY_SHAPES = [/\bsk-[A-Za-z0-9_-]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];

/** What is wrong, naming the variable or file but never printing the key itself. */
export function findLeaks(env: Record<string, string | undefined>, files: { name: string; content: string }[]) {
  const secrets = SECRETS.flatMap((name) => {
    const value = env[name];
    return value && value.length >= 8 ? [{ name, value }] : [];
  });
  const looksSecret = (text: string) =>
    secrets.some((s) => text.includes(s.value)) || KEY_SHAPES.some((shape) => shape.test(text));

  // Anything named NEXT_PUBLIC_ is copied into the browser code.
  const publicVariables = Object.entries(env)
    .filter(([name, value]) => name.startsWith("NEXT_PUBLIC_") && value)
    .filter(([name, value]) => /SECRET|TOKEN|API_KEY|PASSWORD/.test(name) || looksSecret(value!))
    .map(([name]) => `${name} looks like a secret, but NEXT_PUBLIC_ variables are visible to everyone`);

  const leakedFiles = files.filter((f) => looksSecret(f.content)).map((f) => `a key is inside ${f.name}`);
  return [...publicVariables, ...leakedFiles];
}

function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const root = ".next/static"; // everything the browser can download
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const name = join(entry.parentPath, entry.name);
      return { name, content: readFileSync(name, "utf8") };
    });

  const leaks = findLeaks(process.env, files);
  if (leaks.length) {
    console.error(`Secret check failed:\n- ${leaks.join("\n- ")}`);
    process.exit(1);
  }
  console.log(`Secret check passed: no keys in ${files.length} browser files.`);
}

if (process.argv[1]?.endsWith("check-secrets.ts")) main();
