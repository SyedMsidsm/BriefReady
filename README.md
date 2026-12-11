# BriefReady

Paste a client's project request. BriefReady shows what they confirmed, what is still unclear and
what they never mentioned, then writes the questions to send back.

**[Try it live](https://brief-ready-flax-kappa.vercel.app/)**. No sign-in. Press "Bakery website" to
see a result at once.

![The bakery example: labelled points, then the draft brief and the client questions](docs/demo.gif)

Built by Syed Musid Syed Mohsin (team Quanta) for CodeEncoders, Round 2.

## What it does

- Labels each point Confirmed, Unclear or Missing, quotes the client's own words and
  underlines them in the original message.
- Boxes vague words such as "modern" or "ASAP" and asks what they mean.
- Drafts a brief from the Confirmed points only. Every other field reads "To be confirmed", and you
  can edit all of it.
- Lists the questions for the client, with the decisions most often left out first. Copy them as
  plain text or Markdown.
- Lets you correct it. Change the project type, mark a quoted point Confirmed or Unclear, remove a
  point, and write down your own assumptions, which are copied apart from the brief.

It also reads PDF, Word and text files, and keeps your last 10 results in your browser.

## How it works

The AI model suggests a label, a short summary and a quote for each point. Code then decides what
you see:

1. It searches for the quote in the request. A point whose quote isn't there becomes Missing.
2. It lowers Confirmed to Unclear when the wording is vague, and removes a summary that adds a
   number the quote doesn't have.
3. It adds every decision on the checklist that nothing covers, as Missing.
4. It builds the brief from Confirmed points and orders the questions.

If the main model fails, a backup model is tried. If both fail, you still get the vague words and the
checklist, with a banner saying the AI is unavailable.

```mermaid
flowchart LR
  subgraph Browser
    A[Paste or upload] --> B[Mask emails, phones, links]
    H[Review, edit, copy] --> I[(Saved in this browser)]
  end
  subgraph Server
    C[Origin, bot and usage checks] --> D[AI: main model, then backup]
    D --> E[Find every quote in the text]
    E --> F[Rules, checklist, brief, questions]
  end
  B --> C
  F --> H
```

Built with Next.js, React, TypeScript, Tailwind CSS and Zod, hosted on Vercel. There is no database.

## How accurate it is

Tested on 15 real Freelancer.com job posts that were labelled by hand before the tool was built.
Three runs on the current version:

| Measure | Result |
|---|---|
| Labels matching the hand labels | **82%** on average (80% to 84%) |
| Said Confirmed where the hand label said Missing | 0 of 105, in every run |
| Quotes from the AI that are really in the text | 98% to 100% |
| Made-up quotes caught and dropped | 3, 2 and 0 |
| Requests answered | 45 of 45 |
| Median time | 9 to 10 seconds |

Read 82% as a little optimistic. The labelling rules were designed on 5 other posts, but these 15
had been scored once before the rules were written. On 15 posts collected after most of the rules
were finished, an earlier version scored 69% (those were labelled by the AI coding assistant).
Method: [docs/eval-results.md](docs/eval-results.md).

## Model choice

Seven models, all on Adaption, on the 5 posts used for tuning:

| Model | Labels matching | Median time |
|---|---|---|
| glm-5.3-flash | 80% | 14.7 s |
| deepseek-v4-flash (main) | 77% | 5.9 s |
| gemma-4-26b-a4b-it (backup) | 74% | 4.0 s |
| glm-5.2 | 71% | 8.3 s |
| qwen3.8-27b | 71% | 5.6 s |
| gemma-4-31b-it | 66% | 7.8 s |
| qwen3.5-397b (answered 4 of 5) | 60% | 13.0 s |

Five posts can't separate 80% from 77%, and the top scorer makes you wait more than twice as long.
The backup is from a different model family and is the fastest. Details:
[docs/model-bakeoff.md](docs/model-bakeoff.md).

## Privacy and security

- Emails, phone numbers and links are masked in your browser before anything is sent. Names are
  not detected, and the page says so.
- The masked text goes to Adaption's API. BriefReady's server doesn't store it or log it.
- Files are read in your browser and never uploaded.
- Each person gets 20 AI checks an hour and 40 a day, with 300 a day for everyone together. A
  Cloudflare Turnstile check keeps scripts out.
- API keys stay on the server, and the build fails if one reaches the browser code.
- The server only accepts requests from its own page, and sends a Content Security Policy and
  related headers.

### What these protections don't stop

- The same-origin check only stops other websites. A script can fake it.
- Usage limits count IP addresses, so someone with many addresses can get past them. The daily cap
  still applies.
- If the limit service or the bot check is down, requests are let through so the app keeps working.
- A request can contain instructions aimed at the AI. They can't create a Confirmed point without a
  real quote. They could attach a real quote to the wrong claim, so every quote is shown next to its point.

## Tests

- 218 unit tests cover the quote checker, masking, labelling rules, file reading and the server route.
- Browser tests run the whole flow on the live site at desktop and phone width, with an
  [axe](https://github.com/dequelabs/axe-core) scan on each screen: no WCAG A or AA violations. It
  hasn't been tried with a screen reader by a person.

## Run it locally

You need Node 24 and an Adaption API key.

```
npm install
cp .env.example .env.local
npm run dev
```

Put the key in `.env.local` as `ADAPTION_API_KEY`. The usage limits and bot check stay off unless you
add their keys too.

```
npm test            # unit tests
npm run build       # build, then check that no key leaked into it
npm run test:e2e    # browser tests against the live site (needs Edge)
```

## Known limits

- English only, one request at a time.
- A quote can be real and still not support the label next to it.

## Three improvements for Round 3

1. **Update the brief from the client's reply.** Paste the client's answer, and BriefReady re-runs
   verification against the original request plus the reply. It shows which items moved from Missing
   or Unclear to Confirmed, each with a quote from the reply, and updates the brief and the remaining
   questions.
   *Done when:* on 3 fixture pairs (request and reply), every answered decision changes label, with a
   verified reply quote, and nothing unanswered changes.
2. **Multiple-choice client questions.** Each question gets 2–4 sensible options plus "Other", for
   example *Revisions: 1 round / 2 rounds / unlimited until approval / Other*. The user can copy them
   as a numbered list the client can answer in one line ("1b, 2a, 3c"), and paste that answer back in
   to fill in the brief.
   *Done when:* the top 7 questions all have options, and pasting "1b 2a" updates the matching items.
3. **Contradiction detector.** It flags statements in the request that conflict, showing both quotes.
   Our study found real cases: one post asked for "3–4 pages" in the opening and "2–3" in the
   deliverables, and another listed a budget range while asking for fixed-price proposals.
   Conflicting items are labelled Unclear, with a question asking which is correct.
   *Done when:* the detector finds the conflicts in 5 seeded fixtures (numbers, dates, budgets,
   platforms), with no false conflicts on the 5 clean fixtures.

## AI use

The product uses two AI models on Adaption to read requests. The code and documents were written with
an AI coding assistant (Claude). The 20-post study that the accuracy figures rest on was labelled by
the author, with some help from AI.
