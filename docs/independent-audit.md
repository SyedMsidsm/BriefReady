# Independent audit, 19 December 2026

A tester using an AI assistant ran 60 live requests, 120 offline fallback cases and the Yoga studio
task on a Samsung phone, and wrote a 10-page report. Its own score: 72 / 100 ("a strong demo with a
risky handoff"). The score is the tester's judgment, not a measurement. The report is a convenience
sample of 120 short English Freelancer listings, with no iOS and no human panel.

## What it measured

- 60 live AI results: project type agreed on 55, all 143 visible quote buttons matched the input
  text, median wait 19.4 s (automated Chrome, including the bot check).
- All 120 pasted, PDF, DOCX and TXT imports matched the source text.
- The Yoga studio task worked on a phone: the page-count conflict cleared, four answers applied.

## Fixed the same day

| Finding | Change |
|---|---|
| With the AI down, 839 of 840 rows said "Missing" while the reason said they were not checked | Those rows now say "Not checked", in grey |
| A price typed into the brief stayed in the copy after its point was marked unclear or removed | The copy marks it "(added by you, not confirmed by the client)", and so does the Brief tab |
| 58 of 60 default lists offered "unlimited" revisions | The default choices are 1, 2 or 3 rounds |
| The examples were below the fold on a phone | The examples now come before the box |
| The 20-character minimum was only explained after typing; "Ctrl+Enter" showed on phones; "Word" for DOCX | Stated up front; shortcut shown only where there is a keyboard; "DOCX" |

## Not fixed: known limits and roadmap

- **A vague word makes a whole sentence Unclear.** "Should be able to" is no longer treated as
  vague, since it states a requirement (fixed 19 Dec, after this report). Other vague words still
  take the whole sentence with them. Next step: split a sentence into its separate facts.
- **A quote can match while the brief loses part of the meaning.** Three articles became a paragraph
  count. Quantity, length and timing need separate fields.
- **Fast cuts in a video were read as a delivery deadline.** Pacing and urgency need telling apart.
- **The default seven questions can miss the main decision**, such as shopping or booking. Unresolved
  choices that change the estimate should come first, and duplicates should merge.
- **A range counted as agreed rounds.** "One or two" should stay visible, with a question whether
  the fee covers the second.
- **4 of 60 live results found no task**, and a rejected quote can lose film length. Offer to pick
  the missing words by hand.
- **Fallback and answer choices ignore the kind of work.** Without the AI everything is a general
  project, and budget choices are in dollars. Next step: choose the work type and currency first.
- **The question tab counts all questions, while the button copies the top 7.**
- **The "Masked before sending" line shows the original email on screen.** Hide it for screen sharing.
- **File errors share one message**, and the 15,000-character file limit is not stated up front.
