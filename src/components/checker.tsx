"use client";

import { useState } from "react";
import { DECISION_NAMES, LABELS, toPlainText, vagueByWord } from "../lib/export";
import { mask, type Masked } from "../lib/mask";
import type { Analysis, Item, Label, VagueHit } from "../lib/schema";
import { detectVague } from "../lib/vague/detect";

const MIN = 20;
const MAX = 6000;

const BADGES: Record<Label, { text: string; style: string }> = {
  confirmed: { text: "✓ Confirmed", style: "bg-confirmed-bg text-confirmed" },
  unclear: { text: "? Unclear", style: "bg-unclear-bg text-unclear" },
  missing: { text: "– Missing", style: "bg-missing-bg text-missing" },
};

const button = "cursor-pointer rounded-control border px-4 py-2 font-semibold disabled:cursor-default disabled:opacity-50";

interface Sent {
  text: string;
  masked: Masked[];
  vague: VagueHit[];
}

export function Checker() {
  const [input, setInput] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const [result, setResult] = useState<Analysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  const length = input.trim().length;
  const problem =
    length > MAX
      ? `This is ${length.toLocaleString("en")} characters; the limit is 6,000. Paste the part that describes the project.`
      : length > 0 && length < MIN
        ? "Add a little more: at least 20 characters."
        : "";
  const canCheck = !busy && length >= MIN && length <= MAX;

  async function check() {
    if (!canCheck) return;
    // Contact details are hidden here, before anything leaves the browser.
    const { text, masked } = mask(input.trim());
    setSent({ text, masked, vague: detectVague(text) });
    setResult(null);
    setCopyStatus("");
    setBusy(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (response.ok) setResult(await response.json());
    } catch {
      // No result: the banner below explains, and the rule check stays on screen.
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!sent) return;
    try {
      await navigator.clipboard.writeText(toPlainText(result?.items ?? [], sent.vague));
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Your browser blocked copying");
    }
  }

  const aiFailed = sent && !busy && !result?.meta.aiUsed;

  return (
    <>
      <label htmlFor="request" className="mt-6 mb-2 block font-semibold">
        Client request
      </label>
      <textarea
        id="request"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) check();
        }}
        aria-describedby="request-help"
        placeholder="Paste the client's message here"
        className="min-h-[220px] w-full resize-y rounded-control border border-line bg-surface p-3 font-serif text-lg"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={check} disabled={!canCheck} className={`${button} border-ink bg-ink text-surface`}>
          {busy ? "Checking…" : "Check request"}
        </button>
        <span className="text-sm text-muted">{length.toLocaleString("en")} / 6,000</span>
      </div>
      {problem && <p className="mt-2 text-unclear">{problem}</p>}
      <p id="request-help" className="mt-2 text-sm text-muted">
        Emails, phone numbers and links are masked before anything leaves your browser. Names are not
        detected, so remove them if needed. English only for now.
      </p>

      <p role="status" className="mt-6 font-semibold">
        {busy ? "Rule check done · Asking the AI…" : result?.meta.aiUsed ? summarise(result.items) : ""}
      </p>

      {aiFailed && (
        <div className="rounded-control bg-unclear-bg p-3 text-unclear">
          The AI check is unavailable right now, so this shows the rule-based check only.{" "}
          <button type="button" onClick={check} disabled={!canCheck} className="cursor-pointer font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {sent && (
        <>
          {result && result.items.length > 0 && (
            <ul className="mt-2">
              {LABELS.flatMap((label) => result.items.filter((item) => item.label === label)).map((item) => (
                <ResultItem key={item.id} item={item} />
              ))}
            </ul>
          )}
          {result?.meta.aiUsed && result.items.length === 0 && (
            <p className="mt-2 text-muted">The AI found no project details in this text.</p>
          )}

          {sent.vague.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-2 text-lg font-bold">Vague words to ask about</h2>
              <ul>
                {vagueByWord(sent.vague).map((hit) => (
                  <li key={hit.start} className="border-b border-line py-3">
                    <span className="rounded-badge border border-dashed border-unclear px-1 font-serif">{hit.term}</span>{" "}
                    <span className="text-muted">{hit.reason}</span>
                    <p className="mt-1">{hit.question}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-8">
            <h2 className="mb-2 text-lg font-bold">What was checked</h2>
            <p className="mb-2 text-sm text-muted">
              {sent.masked.length
                ? `Masked before sending: ${sent.masked.map((m) => m.value).join(", ")}`
                : "No contact details found to mask."}
            </p>
            <p className="rounded-control border border-line bg-surface p-3 font-serif whitespace-pre-wrap">{sent.text}</p>
          </section>

          {!busy && (
            <div className="mt-4 flex items-center gap-3">
              <button type="button" onClick={copy} className={`${button} border-ink bg-ink text-surface`}>
                Copy results
              </button>
              <span role="status" className="text-sm text-muted">{copyStatus}</span>
            </div>
          )}
        </>
      )}
    </>
  );
}

function summarise(items: Item[]) {
  return LABELS.map((label) => `${items.filter((i) => i.label === label).length} ${label}`).join(" · ");
}

function ResultItem({ item }: { item: Item }) {
  const badge = BADGES[item.label];
  return (
    <li className="border-b border-line py-3">
      <span className={`rounded-badge px-1.5 py-0.5 text-sm font-semibold ${badge.style}`}>{badge.text}</span>{" "}
      <span className="font-semibold">{DECISION_NAMES[item.decision]}</span>
      {item.quote && (
        <>
          {item.summary && <p className="mt-1">{item.summary}</p>}
          <blockquote className="mt-1 border-l-2 border-line pl-3 font-serif">“{item.quote.text}”</blockquote>
        </>
      )}
      <p className="mt-1 text-sm text-muted">{item.reason}</p>
    </li>
  );
}
