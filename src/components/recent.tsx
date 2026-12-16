"use client";

import { useState } from "react";
import { clearDrafts, deleteDraft, loadDrafts, restoreDrafts, type Draft } from "../lib/drafts";
import { secondary } from "./styles";

const PANEL = "recent-drafts";

export function Recent({ onOpen }: { onOpen: (draft: Draft) => void }) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [cleared, setCleared] = useState<Draft[]>([]); // until the list is closed

  return (
    <>
      <button type="button" popoverTarget={PANEL} className={`${secondary} py-1 text-sm`}>
        Recent ▾
      </button>
      {/* A native popover: Escape and clicking outside close it. */}
      <div
        id={PANEL}
        popover="auto"
        onToggle={(e) => {
          if (e.newState !== "open") return;
          setDrafts(loadDrafts());
          setCleared([]);
        }}
        className="inset-auto top-14 right-4 max-h-[70vh] w-[min(360px,calc(100vw-32px))] overflow-auto rounded-control border border-line bg-surface p-3 text-ink"
      >
        <h2 className="font-bold">Recent requests</h2>
        <p className="text-sm text-muted">Saved only in this browser.</p>
        {cleared.length > 0 && (
          <p role="status" className="mt-2 text-sm">
            All drafts cleared.{" "}
            <button
              type="button"
              onClick={() => {
                restoreDrafts(cleared);
                setDrafts(loadDrafts());
                setCleared([]);
              }}
              className="cursor-pointer font-semibold underline"
            >
              Undo
            </button>
          </p>
        )}
        {drafts.length === 0 ? (
          <p className="mt-2 text-muted">Nothing saved yet.</p>
        ) : (
          <>
            <ul className="mt-2">
              {drafts.map((draft) => {
                const title = `${draft.sent.text.slice(0, 50)}${draft.sent.text.length > 50 ? "…" : ""}`;
                return (
                  <li key={draft.id} className="flex items-start gap-2 border-t border-line py-2">
                    <button
                      type="button"
                      popoverTarget={PANEL}
                      popoverTargetAction="hide"
                      onClick={() => onOpen(draft)}
                      className="min-w-0 flex-1 cursor-pointer text-left break-words"
                    >
                      <span className="block font-serif">{title}</span>
                      <span className="text-sm text-muted">{new Date(draft.savedAt).toLocaleString()}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteDraft(draft.id);
                        setDrafts(loadDrafts());
                      }}
                      aria-label={`Delete: ${title}`}
                      className="size-8 cursor-pointer rounded-control border border-line text-muted"
                    >
                      ✕
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => {
                setCleared(clearDrafts());
                setDrafts([]);
              }}
              className="mt-2 cursor-pointer text-sm text-missing underline"
            >
              Clear all drafts
            </button>
          </>
        )}
      </div>
    </>
  );
}
