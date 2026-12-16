// The built-in examples are answered from a saved copy of the AI's reply, so they load at
// once and work even if the AI provider is down (SPEC F17). Everything after the AI step
// (quote check, grounding rules, checklist) still runs live. User requests are never stored.
import saved from "./example-results.json";
import { EXAMPLES } from "./examples";
import { PROMPT_VERSION, REPLY_PROMPT_VERSION } from "./llm/prompt";
import { mask } from "./mask";
import { modelOutput, replyOutput, type Asked } from "./schema";

export function cachedExample(maskedText: string) {
  const example = EXAMPLES.find((e) => mask(e.text).text === maskedText);
  // An answer recorded with an older prompt is ignored.
  if (!example || saved.promptVersion !== PROMPT_VERSION) return null;
  const result = saved.results.find((r) => r.name === example.name);
  return result ? { output: modelOutput.parse(result.output), model: result.model, retries: 0 } : null;
}

/**
 * The saved answer to a sample reply. It is stored by decision, not by question number, so it
 * still fits after the user reorders or edits the questions.
 */
export function cachedReply(maskedReply: string, questions: Asked[]) {
  const example = EXAMPLES.find((e) => e.reply === maskedReply);
  if (!example || saved.replyPromptVersion !== REPLY_PROMPT_VERSION) return null;
  const result = saved.replies.find((r) => r.name === example.name);
  if (!result) return null;
  const answers = result.answers.flatMap(({ decision, label, quote }) => {
    const question = questions.find((q) => q.decision === decision);
    return question ? [{ question: question.number, label, quote }] : [];
  });
  return { output: replyOutput.parse({ answers }), model: result.model, retries: 0 };
}
