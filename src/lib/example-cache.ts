// The built-in examples are answered from a saved copy of the AI's reply, so they load at
// once and work even if the AI provider is down (SPEC F17). Everything after the AI step
// (quote check, grounding rules, checklist) still runs live. User requests are never stored.
import saved from "./example-results.json";
import { EXAMPLES } from "./examples";
import { PROMPT_VERSION } from "./llm/prompt";
import { mask } from "./mask";
import { modelOutput } from "./schema";

export function cachedExample(maskedText: string) {
  const example = EXAMPLES.find((e) => mask(e.text).text === maskedText);
  // An answer recorded with an older prompt is ignored.
  if (!example || saved.promptVersion !== PROMPT_VERSION) return null;
  const result = saved.results.find((r) => r.name === example.name);
  return result ? { output: modelOutput.parse(result.output), model: result.model, retries: 0 } : null;
}
