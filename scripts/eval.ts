// Scores labelled requests the way the app would show them (SPEC sections 9 and 13).
// Usage: npm run eval -- --set=held-out gemma-4-26b-a4b-it  (the 15 study posts we report)
//        npm run eval -- --set=tuning                       (the other 5 study posts)
//        npm run eval                                       (made-up requests, all candidate models)
import { readdirSync, readFileSync } from "node:fs";
import { assemble } from "../src/lib/assemble";
import { extract } from "../src/lib/llm/adaption";
import { mask } from "../src/lib/mask";
import type { DecisionKey, Item, Label } from "../src/lib/schema";
import { detectVague } from "../src/lib/vague/detect";
import { verifyItems } from "../src/lib/verify/quote";

const CANDIDATES = [
  "gemma-4-26b-a4b-it", "gemma-4-31b-it", "glm-5.3-flash", "glm-5.2",
  "qwen3.8-27b", "qwen4-35b-a3b", "qwen3.5-397b", "deepseek-v4.1-flash-1017",
];
const CORE: DecisionKey[] = [
  "pages_screens", "features", "content_owner", "deadline", "budget", "revisions", "definition_of_done",
];
const DIR = "tests/fixtures/requests";
// Study posts used for tuning (SPEC section 13). Accuracy is reported on the other 15.
const TUNING = ["01", "04", "06", "16", "17"];
const SET = process.argv.find((arg) => arg.startsWith("--set="))?.slice(6) ?? "synthetic";

const inSet = (name: string) =>
  SET === "synthetic"
    ? name.startsWith("synthetic")
    : /^\d\d$/.test(name) && TUNING.includes(name) === (SET === "tuning");

const requests = readdirSync(DIR)
  .filter((file) => file.endsWith(".txt") && inSet(file.slice(0, -4)))
  .sort()
  .map((file) => ({
    name: file.slice(0, -4),
    text: mask(readFileSync(`${DIR}/${file}`, "utf8").trim()).text,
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
  let answered = 0, firstTry = 0, quotes = 0, invented = 0, agreed = 0, falseConfirmed = 0;
  const byDecision = new Map(CORE.map((decision) => [decision, 0]));
  const misses: string[] = [];
  const times: number[] = [];
  const errors = new Set<string>();

  for (const { name, text, expected } of requests) {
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
      invented += items.filter((item) => item.rejectedQuote !== undefined).length;
      const shown = assemble(output.projectType, items, detectVague(text), text).items;
      for (const decision of CORE) {
        const got = labelFor(shown, decision);
        if (got === expected[decision]) {
          agreed++;
          byDecision.set(decision, byDecision.get(decision)! + 1);
        } else {
          misses.push(`${name} ${decision}: study ${expected[decision]}, app ${got}`);
          if (got === "confirmed" && expected[decision] === "missing") falseConfirmed++;
        }
      }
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
    percent(quotes - invented, quotes),
    String(invented),
    // An unanswered request scores nothing.
    `${agreed}/${n * CORE.length} (${percent(agreed, n * CORE.length)})`,
    String(falseConfirmed),
    `${(median / 1000).toFixed(1)} s`,
    `${(times[n - 1] / 1000).toFixed(1)} s`,
  ];
  const detail = [
    `${model} by decision: ${CORE.map((decision) => `${decision} ${byDecision.get(decision)}/${n}`).join(", ")}`,
    ...misses.map((miss) => `  ${miss}`),
  ].join("\n");
  return { row, detail, errors: [...errors].map((message) => `${model}: ${message}`) };
}

async function main() {
  const named = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
  const models = named.length ? named : CANDIDATES;
  if (!requests.length) throw new Error(`No requests found for --set=${SET}`);
  console.log(`${SET} set: ${requests.length} requests, ${models.length} models\n`);
  // One call at a time: the provider limits how fast we can ask.
  const results = [];
  for (const model of models) results.push(await score(model));

  const header = [
    "Model", "Answered", "Valid first try", "Quotes verified", "Invented quotes caught",
    "Label agreement", "Said Confirmed when Missing", "Median time", "Slowest",
  ];
  for (const row of [header, header.map(() => "---"), ...results.map((r) => r.row)])
    console.log(`| ${row.join(" | ")} |`);
  for (const { detail } of results) console.log(`\n${detail}`);
  const errors = results.flatMap((r) => r.errors);
  if (errors.length) console.log(`\nErrors:\n${errors.join("\n")}`);
  if (rateLimits) console.log(`\nRate limited ${rateLimits} times (waited and retried).`);
}

main();
