"use client";

import { useState } from "react";
import { secondary } from "./styles";

const MAX = 6000;

/** Where the client's answers are pasted, and what they changed. */
export function ReplyBox({ onRead }: { onRead: (text: string) => string[] }) {
  const [text, setText] = useState("");
  const [changes, setChanges] = useState<string[]>([]);

  const read = () => {
    if (!text.trim()) return setChanges(["Paste the client's reply first."]);
    setChanges(onRead(text.trim()));
  };

  return (
    <section aria-label="Client's reply" className="mt-4 rounded-control border border-line bg-surface p-3">
      <label htmlFor="reply" className="block font-semibold">
        The client&apos;s reply
      </label>
      <p id="reply-help" className="text-sm text-muted">
        Answer codes such as “1b, 2a” are matched to the list you last copied. Contact details are masked.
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
      <button type="button" onClick={read} className={`${secondary} mt-2`}>
        Read reply
      </button>
      <div role="status">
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
