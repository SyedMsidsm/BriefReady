// Saves the AI's answer for each built-in example and its sample reply, so they load instantly
// (SPEC F17). The reply answers are the check of improvement 1 against the real model.
// Run again when the examples or the prompt change, and read the labels before committing.
import { writeFileSync } from "node:fs";
import { assemble } from "../src/lib/assemble";
import { EXAMPLES } from "../src/lib/examples";
import { answersWithFallback, extractWithFallback } from "../src/lib/llm/adaption";
import { PROMPT_VERSION, REPLY_PROMPT_VERSION } from "../src/lib/llm/prompt";
import { mask } from "../src/lib/mask";
import { detectVague } from "../src/lib/vague/detect";
import { asSent, cleanReply, openQuestions } from "../src/lib/reply";
import { verifyItems } from "../src/lib/verify/quote";
import { verifyReply } from "../src/lib/verify/reply";

async function main() {
  const results = [];
  const replies = [];
  for (const example of EXAMPLES) {
    const { text } = mask(example.text);
    const ai = await extractWithFallback(text);
    if (!ai || ai === "busy") throw new Error(`No answer for "${example.name}"`);
    results.push({ name: example.name, model: ai.model, output: ai.output });

    const report = assemble(ai.output.projectType, verifyItems(text, ai.output.items), detectVague(text), text);
    const { items } = report;
    console.log(`\n${example.name} (${ai.model}, ${ai.output.projectType})`);
    for (const item of items) console.log(`  ${item.label.padEnd(9)} ${item.decision.padEnd(18)} ${item.quote?.text ?? ""}`);

    const reply = cleanReply(example.reply, asSent(report.questions, true));
    const asked = openQuestions({ projectType: ai.output.projectType, ...report, meta: { aiUsed: true, quotesChecked: 0 } }, reply);
    const read = await answersWithFallback(reply, asked);
    if (!read || read === "busy") throw new Error(`No answer to the reply for "${example.name}"`);
    const checked = verifyReply(reply, asked, read.output.answers);
    const decisionOf = (number: number) => asked.find((q) => q.number === number)!.decision;
    replies.push({
      name: example.name,
      model: read.model,
      answers: read.output.answers.map((a) => ({ decision: decisionOf(a.question), label: a.label, quote: a.quote })),
    });
    console.log(`  reply (${read.model}): ${checked.rejected} rejected, ${checked.open.length} put off`);
    for (const a of checked.answers) console.log(`    ${a.label.padEnd(9)} ${decisionOf(a.number).padEnd(18)} ${a.quote.text}`);
  }

  writeFileSync("src/lib/example-results.json", `${JSON.stringify({ promptVersion: PROMPT_VERSION, results, replyPromptVersion: REPLY_PROMPT_VERSION, replies }, null, 2)}\n`);
  console.log("\nSaved to src/lib/example-results.json");
}

main();
