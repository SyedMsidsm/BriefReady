# BriefReady

Paste a client's project request. BriefReady shows what they confirmed, what is still unclear and
what they never mentioned, then writes the questions to send back. When the client answers, paste
their reply and the brief updates.

[Try it live](https://brief-ready-flax-kappa.vercel.app/). No sign-in. Press "Yoga studio" to see a
result at once, including a contradiction and a client reply.

![The yoga example: a contradiction found, the questions, the client's reply applied to the brief](docs/demo.gif)

Built by Syed Musid Syed Mohsin (team Quanta) for CodeEncoders India 2026, Rounds 2 and 3. The
Round 3 summary is in [docs/BriefReady-Round3.pdf](docs/BriefReady-Round3.pdf).

## The three improvements promised for Round 3

| Promise | What was delivered | Where to click | Test that proves it |
|---|---|---|---|
| Update the brief from the client's reply. Each change shows a quote from the reply. | Paste the reply into "Client's reply". Answer codes are read by rules, ordinary words by the AI, and code checks that every quote is in the reply. The brief, the points and the open questions update, with a list of what changed. "I'll let you know" leaves the question open. A second reply adds to the first and the same reply twice changes nothing. | Yoga studio, then "Try a sample reply", then "Read reply" | `tests/unit/free-reply.test.ts`, `tests/unit/reply.test.ts`, e2e "a sample reply in ordinary words fills the brief" |
| Multiple-choice client questions, answered in one line ("1b, 2a, 3c"). | Every question has 2 to 4 editable choices. The copied message numbers the questions, letters the choices, adds "Other" and says how to reply. Pasting "1b 2a" fills exactly those two points, even after you reorder, edit or delete questions. | Questions tab, "Copy questions", then paste "1b 2a" into the reply box | `tests/unit/choices.test.ts`, `tests/unit/reply.test.ts` ("'1b 2a' updates exactly the two matching points"), e2e "answer codes from the client fill the brief" |
| A contradiction detector that shows both quotes. | A request that says two things is flagged "1 contradiction". Both quotes are underlined, the point is Unclear and out of the brief, and the first question asks which one is correct. Code rules cover page, screen and revision counts, deadlines, budgets and "only iOS", "only Android". | Yoga studio ("three - four pages" and "8 pages") | `tests/unit/conflicts.test.ts`: 9 seeded contradictions found, 22 clean sentences raise no alarm |

Done-when, as written in the plan: 3 request and reply pairs change exactly the answered points, each with a
checked quote (`free-reply.test.ts`); the top 7 questions all have choices and "1b 2a" updates the
matching points (`choices.test.ts`, `reply.test.ts`); at least 5 seeded contradictions found and 5 clean
requests quiet (`conflicts.test.ts` has 9 and 22). Round 3 also changed how failure looks: with the AI
down, points that were never checked say "Not checked" instead of "Missing", and codes and
contradictions still work.

## What it does

- Labels each point Confirmed, Unclear or Missing, quotes the client's own words and underlines them
  in the original message. Code checks every quote against the text.
- Boxes vague words such as "modern" or "ASAP" and asks what they mean.
- Drafts a brief from the Confirmed points only. Everything else reads "To be confirmed", and all of
  it is editable. A value you type for a point the client never confirmed is copied as "(added by
  you, not confirmed by the client)".
- Lists the questions for the client, the decisions most often left out first, each with choices.
- Lets you correct it: change the project type, mark a quoted point Confirmed or Unclear, remove a
  point (with Undo), add or delete deliverables, and write down assumptions that are copied apart
  from the brief.
- Keeps your work. The box and the result survive a refresh, Back returns to the start screen, the
  same request reopens its saved result, Retry keeps what you typed, and the last 10 results are
  saved in your browser. "Clear all drafts" has an Undo.
- Reads PDF, Word and text files in your browser.
- Works on a phone: the results start on the first screen, and the request box scrolls instead of
  pushing them down.

## How it works

The AI model suggests a label, a short summary and a quote for each point. Code then decides what
you see:

1. It searches for the quote in the request. A point whose quote isn't there becomes Missing.
2. It lowers Confirmed to Unclear when the wording is vague, and removes a summary that adds a
   number the quote doesn't have.
3. It checks the request against itself for contradictions, and rescues a budget or deadline that
   is plainly in the text.
4. It adds every decision on the checklist that nothing covers, as Missing.
5. It builds the brief from Confirmed points and orders the questions, contradictions first.

If the first model fails, two others are tried in turn (`gemma-4-26b-a4b-it`, then `glm-5.2`, then
`qwen3.8-27b`). If all three fail, you still get the vague words, the contradictions, the checklist
and the answer codes, with a banner saying the AI is unavailable.

```mermaid
flowchart LR
  subgraph Browser
    A[Paste or upload] --> B[Mask emails, phones, links]
    H[Review, edit, copy] --> I[(Saved in this browser)]
    R[Client's reply] --> B
  end
  subgraph Server
    C[Origin, bot and usage checks] --> D[AI: three models in turn]
    D --> E[Find every quote in the text]
    E --> F[Rules, contradictions, checklist, brief, questions]
  end
  B --> C
  F --> H
```

Built with Next.js 16, React 19, TypeScript, Tailwind CSS and Zod, hosted on Vercel. There is no
database.

### The hardest problem

Reading a client's reply without letting the AI invent an answer. A reply is short, informal and
often half an answer ("ya 2 rounds is fine, my wife will approve, need it by 10 January"). The AI
is told the reply is data, returns one answer per question with a quote, and then code takes over:
the quote must be in the reply, an answer to a question that wasn't asked is dropped, "I'll let you
know" leaves the question open, an answer can't overwrite a field you typed, and codes win over
words for the questions they answer. A second problem came with it: a reply can contradict the
request ("sorry, our budget is $400" after "$600"), so the reply is compared with the request and
flagged the same way.

## How accurate it is

Tested on 15 real Freelancer.com job posts that were labelled by hand before the tool was built.
Main model `gemma-4-26b-a4b-it`, with the app's 12 second limit per call:

| Measure | 17 Dec, three runs | 19 Dec, final code |
|---|---|---|
| Labels matching the hand labels | 83% on average (82% to 85%) | 84% (88 of 105) |
| Said Confirmed where the hand label said Missing | 0 of 105, every run | 0 of 105 |
| Quotes from the AI that are really in the text | 98% to 99% | 98% |
| Made-up quotes caught and dropped | 2, 1 and 1 | 2 |
| Requests answered | 45 of 45 | 15 of 15 |
| Median time for the AI answer | about 2 seconds | 1.9 seconds |

Read the figures as slightly optimistic. The labelling rules were designed on 5 other posts, but
these 15 had been scored before the rules were written, and the backup models were chosen on them.
On 15 posts collected after most of the rules were finished, an earlier version (with another model)
scored 69%, labelled by the AI coding assistant. Method and misses:
[docs/eval-results.md](docs/eval-results.md).

The 20 job posts are other people's writing, so their text is not in the repository, only our labels
and scores. That is also why the unit tests and GitHub's checks never depend on them: a fresh clone
passes everything without them, and `npm run eval` needs the posts and a key.

## Model choice

All on Adaption, one run each on the 15 posts above:

| Model | Labels matching | Median time |
|---|---|---|
| glm-5.2 (first backup) | 89% | 5.9 s |
| qwen3.8-27b (second backup) | 88% | 5.6 s |
| deepseek-v4.1-flash-1017 | 88% | 4.3 s |
| qwen4-35b-a3b | 86% | 1.2 s |
| gemma-4-26b-a4b-it (main) | 85% | 1.9 s |
| glm-5.3-flash | 85% | 4.1 s |
| qwen3.5-397b (answered 11 of 15) | 60% | 10.0 s |

The main model scored 82% in two more runs, so one run can't separate these scores, and it answers
in about a third of the time of the top two. The backups come from two other model families.
Details: [docs/model-bakeoff.md](docs/model-bakeoff.md).

## Privacy and security

- Emails, phone numbers and links are masked in your browser before anything is sent. Names are not
  detected, and the page says so.
- The masked text goes to Adaption's API. BriefReady's server doesn't store it or log it.
- Files are read in your browser and never uploaded.
- Each person gets 40 AI checks an hour and 100 a day, with 300 a day for everyone together.
- A Cloudflare Turnstile check looks for scripts. If it can't pass, you still get 30 AI checks a day,
  so a strict browser isn't locked out.
- API keys stay on the server, and the build fails if one reaches the browser code.
- The server only accepts requests from its own page, and sends a Content Security Policy and
  related headers.

What these protections don't stop:

- The same-origin check only stops other websites. A script can fake it.
- Usage limits count IP addresses, so someone with many addresses can get past them. The daily cap
  still applies.
- If the limit service or the bot check is down, requests are let through so the app keeps working.
  A request that fails the bot check is the exception: it needs a working limit service.
- A request can contain instructions aimed at the AI. They can't create a Confirmed point without a
  real quote. They could attach a real quote to the wrong claim, so every quote is shown next to its
  point.

## Testing

- 383 unit tests cover the quote checker, masking, the labelling rules, the contradiction rules,
  reading replies and codes, file reading, the usage limits, the bot check and the server route.
  GitHub runs them, lint and the build on every push.
- 12 browser tests run the whole flow at desktop and phone width (24 runs, one of them phone only),
  with an [axe](https://github.com/dequelabs/axe-core) scan on each screen: no WCAG A or AA
  violations. They run against the live site after every push.
- A fresh clone installs, passes the tests, lints and builds with no keys.
- An outside tester with an AI assistant ran 60 live requests and 120 offline cases on 19 Dec. Five
  findings were fixed the same day; the rest are listed below.
  [docs/independent-audit.md](docs/independent-audit.md).
- Not done: a screen reader pass by a person, a test on iPhone, a test by friends on their own
  phones, and contradictions written by someone other than the author.

## Run it locally

You need Node 24 and an Adaption API key.

```
git clone https://github.com/SyedMsidsm/BriefReady
cd BriefReady
npm install
cp .env.example .env.local
npm run dev
```

Put the key in `.env.local` as `ADAPTION_API_KEY`. The usage limits and bot check stay off unless
you add their keys too. Without a key the app still opens, finds contradictions and reads answer
codes, and says the AI is unavailable.

```
npm test            # unit tests
npm run lint
npm run build       # build, then check that no key leaked into it
npm run test:e2e    # browser tests against the live site (needs Edge)
```

To test a local build instead, set `E2E_URL=http://localhost:3000`.

## Known limits

- English only, one request at a time.
- A quote can be real and still not support the label next to it.
- Contradiction rules stay quiet when unsure, so some contradictions are missed. They cover counts,
  budgets, deadlines and "only" platforms. Contradictions suggested by the AI were left out on
  purpose, because they could raise false alarms.
- A vague word makes its whole sentence Unclear, so a separate promise in the same sentence goes
  with it.
- A quote can match while the brief loses part of the meaning (three articles became a page count).
- The default seven questions can miss the main decision of a project, such as shopping or booking.
- Fast cuts in a video were read once as a delivery deadline.
- Without the AI everything is treated as a general project, and the budget choices are in dollars.
- The line "Masked before sending" shows the original email on screen, which matters when sharing a
  screen.
- No iOS testing, no screen reader pass, no scanned PDFs or images (no text recognition).
- The usage limits are small on purpose. Someone who tries more than 40 requests in an hour gets
  the rule-based result with a message saying so.

## Roadmap

In this order, because each step makes the next one more useful.

1. Split a sentence into its separate facts, so one vague word stops taking a whole sentence with it
   (freelancers, one to two days). It fixes the most common wrong "Unclear".
2. Separate fields for quantity, length and timing, so "3 articles" is not a page count (freelancers
   and agencies, two to three days).
3. Choose the kind of work and the currency first, so the fallback and the choices fit (anyone outside
   the US, one day).
4. Put the choices that change the price first, and merge duplicate questions (agencies who quote
   fixed prices, one to two days).
5. Let the user pick the words by hand when the AI found no task (everyone, one day).
6. Save results to an account, so a new browser has them. This is the first step that needs a
   database and sign-in, so it comes last (small teams, about a week).

## AI use

The product uses AI models on Adaption to read requests and replies. The code and documents were
written with an AI coding assistant (Claude). The 20-post study that the accuracy figures rest on was
labelled by the author, with some help from AI.

## Licence

[MIT](LICENSE)
