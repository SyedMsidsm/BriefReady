// Saves the AI's answer for each built-in example, so they load instantly (SPEC F17).
// Run again when the examples or the prompt change, and read the labels before committing.
import { writeFileSync } from "node:fs";
import { assemble } from "../src/lib/assemble";
import { EXAMPLES } from "../src/lib/examples";
import { extractWithFallback } from "../src/lib/llm/adaption";
import { PROMPT_VERSION } from "../src/lib/llm/prompt";
import { mask } from "../src/lib/mask";
import { detectVague } from "../src/lib/vague/detect";
import { verifyItems } from "../src/lib/verify/quote";

async function main() {
  const results = [];
  for (const example of EXAMPLES) {
    const { text } = mask(example.text);
    const ai = await extractWithFallback(text);
    if (!ai || ai === "busy") throw new Error(`No answer for "${example.name}"`);
    results.push({ name: example.name, model: ai.model, output: ai.output });

    const { items } = assemble(ai.output.projectType, verifyItems(text, ai.output.items), detectVague(text));
    console.log(`\n${example.name} (${ai.model}, ${ai.output.projectType})`);
    for (const item of items) console.log(`  ${item.label.padEnd(9)} ${item.decision.padEnd(18)} ${item.quote?.text ?? ""}`);
  }

  writeFileSync("src/lib/example-results.json", `${JSON.stringify({ promptVersion: PROMPT_VERSION, results }, null, 2)}\n`);
  console.log("\nSaved to src/lib/example-results.json");
}

main();
