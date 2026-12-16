"use client";

import { useEffect, useRef, useState } from "react";
import { botToken, BOX_WAITING } from "../lib/bot-token";
import { EXAMPLES } from "../lib/examples";
import { mask } from "../lib/mask";
import { applyReply, cleanReply, openQuestions, readCodes, asSent, type Answer } from "../lib/reply";
import type { Report, Sent } from "../lib/schema";
import { secondary } from "./styles";

const MAX = 6000;

/** Where the client's answers are pasted, and what they changed. */
export function ReplyBox({
  sent,
  report,
  onApply,
}: {
  sent: Sent;
  report: Report;
  onApply: (next: Report, before: Report) => void;
}) {
  const [text, setText] = useState("");
  const [changes, setChanges] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const example = EXAMPLES.find((e) => mask(e.text).text === sent.text);

  // The report can change, and the screen can close, while the AI reads.
  const latest = useRef(report);
  const open = useRef(true);
  useEffect(() => {
    latest.current = report;
  }, [report]);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  /** The AI's answers from the words that aren't codes, or why there are none. */
  async function ask(reply: string) {
    const questions = openQuestions(latest.current, reply);
    if (!questions.length) return { answers: [], messages: [] };
    const notRead = (why: string) => ({
      answers: [],
      messages: [`${why} Only answer codes were read. Your text is still in the box, so you can try again.`],
      failed: true,
    });
    try {
      // Sample replies are answered from a saved copy, so they need no bot check.
      const token = example?.reply === reply ? undefined : await botToken(() => setBusy(BOX_WAITING));
      setBusy("Reading the reply…");
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply, questions, token }),
        signal: AbortSignal.timeout(65_000),
      });
      if (!response.ok) return notRead("The reply couldn't be sent.");
      const result = await response.json();
      if (!result.aiUsed) return notRead(result.notice ?? "The AI is unavailable right now.");
      const idOf = new Map(questions.map((q) => [q.number, q.id]));
      return {
        answers: (result.answers as Answer[]).map((a) => ({ ...a, id: idOf.get(a.number) })),
        messages: [
          ...(result.open as number[]).map((n) => `Question ${n} stays open: the client put it off.`),
          ...(result.rejected ? [`${result.rejected} answer dropped: those words aren't in the reply.`] : []),
        ],
      };
    } catch {
      return notRead("The AI couldn't be reached.");
    }
  }

  async function read() {
    if (busy) return;
    if (!text.trim()) return setChanges(["Paste the client's reply first."]);
    const list = latest.current.sentList ?? asSent(latest.current.questions, true);
    // Contact details are hidden before anything leaves the browser.
    const reply = cleanReply(mask(text.trim()).text, list);
    if (reply.length < 2) return setChanges(["There is nothing to read besides our own questions."]);
    if (latest.current.repliesRead?.includes(reply))
      return setChanges(["Nothing new: this reply was already read."]);

    setBusy("Reading the reply…");
    setChanges([]);
    const ai = readCodes(reply, list).other ? await ask(reply) : { answers: [], messages: [] };
    if (!open.current) return;
    setBusy("");

    const before = latest.current;
    const result = applyReply(before, reply, sent.vague, ai.answers);
    setChanges([...result.changes, ...ai.messages]);
    const done = !("failed" in ai);
    if (result.changed || done) {
      const next = done ? { ...result.report, repliesRead: [...(result.report.repliesRead ?? []), reply] } : result.report;
      latest.current = next;
      onApply(next, before);
    }
  }

  return (
    <section aria-label="Client's reply" className="mt-4 rounded-control border border-line bg-surface p-3">
      <label htmlFor="reply" className="block font-semibold">
        The client&apos;s reply
      </label>
      <p id="reply-help" className="text-sm text-muted">
        In their own words, or answer codes such as “1b, 2a” matched to the list you last copied. Contact details are
        masked. English only.
      </p>
      <textarea
        id="reply"
        autoFocus
        rows={3}
        maxLength={MAX}
        value={text}
        aria-describedby="reply-help"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) read();
        }}
        className="mt-2 w-full resize-y rounded-control border border-line bg-paper px-2 py-1.5"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={read} disabled={!!busy} className={secondary}>
          Read reply
        </button>
        {example && (
          <button type="button" onClick={() => setText(example.reply)} className={`${secondary} text-sm`}>
            Try a sample reply
          </button>
        )}
      </div>
      <div role="status">
        {busy && <p className="mt-3 text-sm text-muted">{busy}</p>}
        {changes.length > 0 && (
          <>
            <h3 className="mt-3 font-semibold">What changed</h3>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {changes.map((change) => (
                <li key={change} className="break-words">
                  {change}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
