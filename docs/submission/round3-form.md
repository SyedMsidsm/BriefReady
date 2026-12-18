# Round 3 form: text for each box

The form's exact boxes were not available when this was written. These blocks follow the Round 2
form (features, technology, what changed, what does not work) plus the three improvements. Paste each
into the matching box and cut what the box does not ask for. Team name: `Quanta`.

## Links

- Live: https://brief-ready-flax-kappa.vercel.app/ (press "Yoga studio")
- Code, MIT licence: https://github.com/SyedMsidsm/BriefReady
- PDF: upload `docs/BriefReady-Round3.pdf` to Drive as a new file, "Anyone with the link: Viewer", and paste that link.

Open all three in a private window first.

## Box 1: the three improvements, and how to see each

1. Update the brief from the client's reply. Open "Yoga studio", press "Got the client's reply? Paste it here", then "Try a sample reply" and "Read reply". Four points change to Confirmed, each with a quote from the reply, and the brief and the remaining questions update. Codes ("1b, 2a") are read by rules, ordinary words by the AI, and code checks that every quote is in the reply. The same reply twice changes nothing.
2. Multiple-choice client questions. On the Questions tab every question has 2 to 4 editable choices. "Copy questions" gives a numbered message with lettered choices and "Other". Pasting "1b 2a" into the reply box fills exactly those two points.
3. Contradiction detector. The yoga request says "three - four pages" and later "8 pages". The result shows "1 contradiction", underlines both quotes, keeps the point Unclear and out of the brief, and asks which is correct. Nine seeded contradictions are found in the tests and 22 clean sentences raise no alarm.

## Box 2: the features completed

All seven core features from Round 1, plus the three improvements above:

- Paste a request (up to 6,000 characters) or upload a PDF, Word or text file, read in the browser.
- Emails, phone numbers and links are masked in the browser before anything is sent.
- Vague words are boxed. Every point is Confirmed, Unclear or Missing, with a quote that code has found in the text.
- Side-by-side review, decision checklists per project type, editable brief and deliverables, a separate Assumptions section, editable and reorderable questions, copy as text or Markdown.
- Round 3 reliability: the box and result survive a refresh, Back and "New request" behave, the same request reopens its saved result, Retry keeps what you typed, Undo after "Clear all drafts". With the AI down, unchecked points say "Not checked" and codes and contradictions still work. A budget or deadline plainly in the text is never reported missing. The results start on the first screen of a phone.

## Box 3: technology and implementation

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Zod, on Vercel. No database, no accounts. Models on Adaption's API: `gemma-4-26b-a4b-it` first, then `glm-5.2`, then `qwen3.8-27b`, chosen by testing seven models on our own labelled posts. Upstash Redis for usage limits, Cloudflare Turnstile as the bot check.

The AI never has the last word. Code finds every quote in the text, lowers vague wording to Unclear, checks the request and the reply against the request for contradictions, adds every checklist decision nothing covers as Missing, and builds the brief from Confirmed points only. Answer choices, answer codes and contradiction rules are plain code, so they work when the AI is down.

Tested: 383 unit tests (GitHub runs them with lint and the build on every push); 12 browser tests at desktop and phone width with an accessibility scan, run on the live site after every push; a fresh clone installs, tests and builds with no keys. Accuracy on 15 real job posts labelled by hand before the build: 84% of labels match (19 Dec, one run), no false Confirmed in 105, 98% of the AI's quotes were in the text, median 1.9 s. This is slightly optimistic because the posts were scored once before the rules were written. An outside tester ran 60 live requests and 120 offline cases; five findings were fixed the same day.

Limits: 40 AI checks an hour and 100 a day per person, 300 a day in total. Keys stay on the server and the build fails if one reaches browser code.

AI use: the product uses AI models to read requests and replies. The code and documents were written with an AI coding assistant (Claude).

## Box 4: what changed from the Round 1 proposal, and why

- Contradiction detection is rules only. AI-suggested contradictions were left out on purpose because they could raise false alarms.
- Questions are ordered by how often our study of 20 real job posts found each decision missing.
- The reply reader shows what changed with a quote, but there is no version history, which was dropped to finish the three improvements properly.
- Added beyond the plan: "Not checked" for points the AI never saw, "(added by you, not confirmed by the client)" in the copied brief, and the fixes from an outside audit.

## Box 5: what does not work yet

- English only, one request at a time. No scanned PDFs or images.
- A quote can be real and still not support its label, so every quote is shown next to its point.
- Contradiction rules stay quiet when unsure, so some contradictions are missed. They cover counts, budgets, deadlines and "only" platforms.
- A vague word makes its whole sentence Unclear, so a separate promise in that sentence goes with it.
- The default seven questions can miss the main decision of a project, such as shopping or booking.
- Without the AI everything is treated as a general project, with budget choices in dollars.
- Not tested on iPhone, not tested with a screen reader by a person, not tested by friends on their own phones.
- Past 40 checks an hour you get the rule-based result with a message.

## Box 6: roadmap

1. Split a sentence into its separate facts (freelancers, 1 to 2 days).
2. Separate fields for quantity, length and timing (freelancers and agencies, 2 to 3 days).
3. Choose the kind of work and the currency first (anyone outside the US, 1 day).
4. Put the choices that change the price first and merge duplicate questions (agencies quoting fixed prices, 1 to 2 days).
5. Pick the words by hand when the AI found no task (everyone, 1 day).
6. Save results to an account (small teams, about a week; the first step that needs a database).
