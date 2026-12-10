# BriefReady: design contract

**Direction: a proofreader's desk.** Paper, ink and three label colours. The client's words are the content, and our UI stays out of their way. No gradients, no purple, no hero section, no card grids, no shadows except on focus.

## The screen's job
Turn one pasted client request into an answer to: *what do I know, what is fuzzy, what must I ask?* Each label must be checkable against the client's own words in one click.

**Primary action:** Step 1, "Check request". Step 2, "Copy questions" (the thing the user sends).

## Layout

### Desktop (≥ 1024 px): two columns, one page
```
┌──────────────────────────────────────────────────────────────────────┐
│ BriefReady   Paste · Check · Send            Recent ▾   New request  │
├──────────────────────────────┬───────────────────────────────────────┤
│ CLIENT REQUEST (sticky)      │ Website · 3 Confirmed 4 Unclear 4 Miss│
│ text with highlights:        │ ✓ 7 quotes checked · 1 rejected        │
│  ▁▁ confirmed (solid)        │ [Review] [Brief] [Questions 8]         │
│  ┈┈ unclear / vague (dotted) │ ─────────────────────────────────────  │
│  [email] masked              │  items / editable brief / questions   │
│                              │                  [Copy ▾]              │
└──────────────────────────────┴───────────────────────────────────────┘
```
- Left column ≈ 42%, sticky, scrolls on its own. Right column holds three tabs (WAI-ARIA tabs pattern).
- Clicking an item's quote **scrolls to and flashes** the span on the left; clicking a highlight selects its item on the right.

### Mobile (< 768 px): one column
The request sits above the results (stacked); linked highlights scroll up to it. Simpler than a fourth tab, and checked at 375 px in the mockup.

### Empty state (Step 1)
A single centred column (max 720 px): a one-line promise, a legend for the labels, the text area, a "Check request" button and three example buttons. Privacy and language notes sit in small text under the box.

**File upload lives inside the paste box, not on a separate screen.** Under the box: "or **upload a file** (PDF, Word, text)", which is a real `<button>` opening the file picker. Dropping a file anywhere on the box also works.
- **Dragging over the box:** a dashed `--ink` border and the text "Drop to read the text from this file".
- **Reading:** under the box, "Reading bakery-brief.pdf…" (`aria-live`).
- **Loaded:** the extracted text fills the box, with a chip above it: "PDF · bakery-brief.pdf · 2 pages · 1,840 characters · read in your browser, not uploaded" and a "Remove" button. The user can edit the text before checking.
- **No selectable text (scanned or image):** an amber inline message: "This file has no selectable text. Copy the text in, or type the key parts."
- **Too long:** an amber inline message: "This file has 21,400 characters; the limit is 15,000. Paste the section that describes the project." Nothing is cut off silently.
- **Wrong type or too big:** "BriefReady reads PDF, Word (.docx) and text files up to 5 MB."

## Tokens (CSS variables → Tailwind theme)
| Token | Value | Use |
|---|---|---|
| `--paper` | `#FAFAF7` | page |
| `--surface` | `#FFFFFF` | text area, panels |
| `--ink` | `#1C1B19` | text, primary button |
| `--muted` | `#5F5C55` | secondary text (contrast 6.5:1 on paper) |
| `--line` | `#E4E2DC` | borders, dividers |
| `--confirmed` / `--confirmed-bg` | `#1D6B44` / `#E5F1E9` | label ✓ |
| `--unclear` / `--unclear-bg` | `#8A5300` / `#FAEFD8` | label ? |
| `--missing` / `--missing-bg` | `#A12D27` / `#FAE6E3` | label – |
| `--focus` | `#1F5FBF` | 2 px focus ring |
| `--mark` | `#FFF1A8` | flash on a linked highlight |

- **Type:** the system UI font stack for the interface; **Georgia/serif for the client's words** (the request and the quotes), so "their words" and "our words" look different at a glance. Scale: 13 / 15 / 17 / 22 / 28 px.
- **Spacing:** 4 px base (4, 8, 12, 16, 24, 32, 48). **Radius:** 6 px for controls, 4 px for badges. Nothing larger.

## Labels never rely on colour alone
| Label | Badge | Highlight in the request |
|---|---|---|
| Confirmed | `✓ Confirmed` on green tint | solid underline |
| Unclear | `? Unclear` on amber tint | dotted underline |
| Missing | `– Missing` on red tint | none (by definition not in the text) |
| Vague term | dashed amber box around the word | with `title` and an accessible description |

## Required states
| State | What the user sees |
|---|---|
| Empty | Promise, legend, text area, examples |
| Checking | The left column shows the masked text with vague words highlighted **instantly**; the right column shows "Rule check done · Asking the AI…" plus 4 skeleton rows; `aria-live="polite"` |
| Result | As in the layout above |
| AI unavailable | An amber banner, "The AI check is unavailable right now, so this shows the rule-based check only", with Retry; checklist items are all Missing |
| Limit reached | The same banner wording, with a time ("Try again in 20 min") and links to the examples |
| Too long or too short | Inline message under the box; the button is disabled with a reason |
| File: dragging, reading, loaded, no text, too long, wrong type | See "File upload" above |
| Non-English | "BriefReady checks English requests only for now." |
| Copied | Toast "Questions copied" (`role="status"`), 2 s |

## Interaction rules
- Every control is a real `<button>`, `<textarea>` or `<input>`; full keyboard path: Tab to the box, Ctrl+Enter to check, ←/→ between tabs.
- Brief fields are inline `<input>`/`<textarea>`; empty fields show the placeholder **"To be confirmed"** in italic muted text and are included in the copy as "To be confirmed".
- Questions: edit in place; move with ↑/↓ buttons (not drag-only); delete with Undo in the toast.
- Motion is limited to the highlight flash (600 ms) and the tab underline; `prefers-reduced-motion` turns both off.

## Patterns rejected
Hero banner, marketing copy, illustrations, gradient buttons, card grids, emoji labels, chat-style UI, sliders, modal dialogs for editing.
