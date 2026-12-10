// Bake-off (SPEC section 9): runs every labelled request through each model and compares them.
// Usage: npm run eval            (all candidates)
//        npm run eval -- glm-5.2 (chosen models)
import { readdirSync, readFileSync } from "node:fs";
import { extract } from "../src/lib/llm/adaption";
import type { DecisionKey, Item, Label } from "../src/lib/schema";
import { verifyItems } from "../src/lib/verify/quote";

const CANDIDATES = [
  "deepseek-v4-flash", "glm-5.3-flash", "glm-5.2", "qwen3.5-397b",
  "qwen3.8-27b", "gemma-4-31b-it", "gemma-4-26b-a4b-it",
];
const CORE: DecisionKey[] = [
  "pages_screens", "features", "content_owner", "deadline", "budget", "revisions", "definition_of_done",
];
const DIR = "tests/fixtures/requests";

const requests = readdirSync(DIR)
  .filter((file) => file.endsWith(".txt"))
  .sort()
  .map((file) => ({
    text: readFileSync(`${DIR}/${file}`, "utf8").trim(),
    expected: JSON.parse(
      readFileSync(`${DIR}/${file.replace(".txt", ".expected.json")}`, "utf8"),
    ) as Record<DecisionKey, Label>,
  }));

let rateLimits = 0;

/** The label a user would see for a decision. */
function labelFor(items: Item[], decision: DecisionKey): Label {
  const labels = items.filter((item) => item.decision === decision).map((item) => item.label);
  return labels.includes("confirmed") ? "confirmed" : labels.includes("unclear") ? "unclear" : "missing";
}

async function score(model: string) {
  let answered = 0, firstTry = 0, quotes = 0, verified = 0, agreed = 0;
  const times: number[] = [];
  const errors = new Set<string>();

  for (const { text, expected } of requests) {
    let started = Date.now();
    try {
      // Being rate limited says nothing about the model, so wait and ask again.
      const { output, retries } = await extract(text, model).catch(async (error: Error) => {
        if (!error.message.endsWith("429")) throw error;
        rateLimits++;
        await new Promise((resolve) => setTimeout(resolve, 65_000));
        started = Date.now();
        return extract(text, model);
      });
      const items = verifyItems(text, output.items);
      answered++;
      if (retries === 0) firstTry++;
      quotes += items.length;
      verified += items.filter((item) => item.quote).length;
      agreed += CORE.filter((decision) => labelFor(items, decision) === expected[decision]).length;
    } catch (error) {
      errors.add((error as Error).message);
    }
    times.push(Date.now() - started);
  }

  const n = requests.length;
  const median = times.sort((a, b) => a - b)[Math.floor(n / 2)];
  const percent = (part: number, whole: number) => (whole ? `${Math.round((100 * part) / whole)}%` : "-");
  const row = [
    model,
    `${answered}/${n}`,
    `${firstTry}/${n}`,
    percent(verified, quotes),
    String(quotes - verified),
    // An unanswered request scores nothing.
    `${agreed}/${n * CORE.length} (${percent(agreed, n * CORE.length)})`,
    `${(median / 1000).toFixed(1)} s`,
    `${(times[n - 1] / 1000).toFixed(1)} s`,
  ];
  return { row, errors: [...errors].map((message) => `${model}: ${message}`) };
}

async function main() {
  const models = process.argv.slice(2).length ? process.argv.slice(2) : CANDIDATES;
  console.log(`${requests.length} requests, ${models.length} models\n`);
  // One call at a time: the provider limits how fast we can ask.
  const results = [];
  for (const model of models) results.push(await score(model));

  const header = [
    "Model", "Answered", "Valid first try", "Quotes verified", "Invented quotes caught",
    "Label agreement", "Median time", "Slowest",
  ];
  for (const row of [header, header.map(() => "---"), ...results.map((r) => r.row)])
    console.log(`| ${row.join(" | ")} |`);
  const errors = results.flatMap((r) => r.errors);
  if (errors.length) console.log(`\nErrors:\n${errors.join("\n")}`);
  if (rateLimits) console.log(`\nRate limited ${rateLimits} times (waited and retried).`);
}

main();
