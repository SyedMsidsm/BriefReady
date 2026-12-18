"use client";

import { useRef, useState } from "react";
import { readUpload } from "../lib/upload";

export interface LoadedFile {
  name: string;
  kind: string;
  pages?: number;
}

/** The text box, with file upload built into it (docs/DESIGN.md). */
export function PasteBox({
  value,
  file,
  autoFocus,
  onChange,
  onFile,
  onSubmit,
}: {
  value: string;
  file: LoadedFile | null;
  autoFocus: boolean;
  onChange: (value: string) => void;
  onFile: (file: LoadedFile | null, text: string) => void;
  onSubmit: () => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState("");
  const [problem, setProblem] = useState("");

  async function open(picked: File | undefined) {
    if (!picked) return;
    setProblem("");
    setReading(picked.name);
    const result = await readUpload(picked);
    setReading("");
    if ("problem" in result) setProblem(result.problem);
    else onFile({ name: picked.name, kind: result.kind, pages: result.pages }, result.text);
  }

  return (
    <>
      <label htmlFor="request" className="mb-2 block font-semibold">
        Client request
      </label>
      {file && (
        <div className="mb-2 flex flex-wrap items-center gap-2 rounded-control border border-line bg-surface px-3 py-1.5 text-sm">
          <span className="rounded-badge border border-ink px-1 font-bold">{file.kind}</span>
          <span className="break-all">{file.name}</span>
          <span className="text-muted">
            {file.pages ? `· ${file.pages} ${file.pages === 1 ? "page" : "pages"} ` : ""}·{" "}
            {value.length.toLocaleString("en")} characters · read in your browser, not uploaded
          </span>
          <button type="button" onClick={() => onFile(null, "")} className="cursor-pointer underline">
            Remove
          </button>
        </div>
      )}
      <div
        className="relative"
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDragging(false);
          open(e.dataTransfer.files[0]);
        }}
      >
        <textarea
          id="request"
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) onSubmit();
          }}
          aria-describedby="request-problem request-help"
          placeholder="Paste the email, chat message or job post here…"
          className="block min-h-[220px] w-full resize-y rounded-control border border-line bg-surface p-3 font-serif text-lg"
        />
        {dragging && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-control border-2 border-dashed border-ink bg-paper font-semibold">
            Drop to read the text from this file
          </div>
        )}
      </div>
      <p className="mt-2 text-muted">
        or{" "}
        <button type="button" onClick={() => picker.current?.click()} className="cursor-pointer text-ink underline">
          upload a file
        </button>{" "}
        (PDF, DOCX or text) · up to 5 MB
      </p>
      <input
        ref={picker}
        type="file"
        accept=".pdf,.docx,.txt,.md"
        hidden
        onChange={(e) => {
          open(e.target.files?.[0]);
          e.target.value = ""; // so the same file can be picked again
        }}
      />
      <p aria-live="polite" className="text-sm text-muted">
        {reading && `Reading ${reading}…`}
      </p>
      {problem && (
        <p role="alert" className="mt-1 rounded-control bg-unclear-bg px-3 py-2 text-unclear">
          {problem}
        </p>
      )}
    </>
  );
}
