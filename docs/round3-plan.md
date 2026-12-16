# Round 3 plan (final)

Written Wed 16 Dec, before the window (16 Dec 23:59 to 19 Dec 23:59 IST). The rules allow planning
before the window. This file has no code, and nothing in it is built yet.

**Goal:** the three promised improvements, exactly as promised, in a product a stranger can use and
cannot easily break. Submit by Sat 19 Dec, 8 PM.

**Spec:** [SPEC.md](../SPEC.md) section 11.

## What decides the round

| Score | Points | Earned by |
|---|---|---|
| Completeness of the product | 25 | All parts, and saying what is left undone |
| The three improvements, as named | 20 | Parts 1 to 4 and their "done when" tests |
| Reliability under normal use | 20 | Parts 0 and 5 |
| Usability and real-world fit | 20 | Parts 2, 3 and 6 |
| Documentation and roadmap | 15 | Part 7 |

From the organisers: a judge uses the link alone; they will try bad input, an empty state, a refresh
and the same action twice; a half-working feature counts against you more than one left out and
declared; anything they cannot open, run or verify does not count.

## Decisions

1. **Bot check:** when it can't pass, the AI still runs, with a small allowance per address.
2. **Models:** `gemma-4-26b-a4b-it` first, then two more from other families.
3. **Left out on purpose:** AI-suggested contradictions. Not promised, and could raise false alarms.
4. **Cut rule:** what can't be finished properly is removed from the screen and declared. The three
   improvements are never cut.
5. **Licence:** MIT.

## Checked on 16 Dec

Broken, with the part that fixes it:

| What happens now | Part |
|---|---|
| In an automated browser the bot check asks for a tick: "Asking the AI…" for a minute, then everything Missing | 0 |
| The main model returns 404, so one backup answers alone | 0 |
| A damaged saved result crashes the whole page (only its item list is checked) | 5 |
| A refresh loses the typed text and the result; Back leaves the app | 5 |
| Retry wipes what was typed in the brief | 5 |
| "Clear all drafts" deletes everything on one tap, with no undo | 5 |
| "Budget around 10k … max 25000" is shown as "No budget is mentioned" | 4 |
| Text that isn't a request gets client questions; a line of only symbols is accepted | 5 |
| The tab says 12 questions and "Copy questions" copies 7, without saying so | 1 |
| "New request" keeps the old text | 5 |
| On a phone the results start 684 px down an 812 px screen | 6 |
| No tab icon (an error on every load), only the framework's "page not found" screen, no preview image for the shared link | 6 |

Already good, to be said under testing: a fresh clone installs, passes 218 tests and builds with no
keys; no known package vulnerabilities; no keys in the git history; security headers present; empty,
fake, old-format and broken files get clear messages; a double tap sends one request; an "ignore your
instructions" request changes nothing; 85% label agreement with no false Confirmed (one run).

## Rules for every part

- Smallest change. No new dependency, no database.
- The AI never has the last word: reply quotes go through the same code check as request quotes.
- Answer choices, answer codes and contradiction checks are code rules, so they work with the AI down.
- Contact details are masked in the browser before a reply is sent.
- Old saved results must still open.
- The reply box and the contradiction notice get their own component files.
- Each part: test first; `npm test`, `npm run lint`, `npm run build`; browser tests on the local
  build; one commit; a plain explanation; push on Syed's yes; browser tests on the live site. If the
  live site breaks, roll back first and fix after.

## One design choice

A reply is read on its own, with the open questions numbered. The AI does not re-read the whole
request, because a second reading comes out slightly different and unanswered points must not change.
Request quotes stay checked against the request, reply quotes against the reply, and code compares the
two for contradictions.

## Traps

1. Highlighting and question wording assume every quote comes from the request
   (`highlight.ts`, `questions.ts`). Reply quotes must be kept apart.
2. Changing the project type keeps only AI items, so an answered Missing point would turn Missing
   again (`edit.ts`). Keep everything that did not come from the checklist.
3. The brief and deliverables copy the quote. For a picked choice the quote is "1b", so they must
   show the choice's text (`brief.ts`).
4. The off-topic filter would drop short answers such as "Me" or "Friday" (`assemble.ts`). An answer
   tied to a question number skips it.
5. The server refuses text under 20 characters, and the English check would reject "1b 2a".
6. Clients often send our own questions back with their answers. Our lines must be removed before the
   reply is read, or "1 round" from our list counts as their answer.
7. The study posts are not in git (other people's words). Tests and CI must not depend on them.
8. Changing the prompt version or a model makes the saved example answers stale: record them again.

## Parts

### 0. Repair what is broken now

- [ ] Commit this plan first.
- [ ] Three models in order. A shorter time limit per call (12 s, the models answer in about 2 s). A
      "busy, try again" message when the provider limits us. Check the Vercel model settings.
- [ ] Record the example answers again.
- [ ] Bot check: say when a box is waiting, stop waiting after 15 s, then run the AI on the small
      allowance (5 a day per address, inside the daily cap of 300, only while the limiter works).
- [ ] Per-person limits raised for judging week (40 an hour, 100 a day).
- [ ] Tests, lint and build run on GitHub on every push.
- [ ] After the push, confirm on the live site that a pasted request gets an AI answer.

### 1. Answer choices on every question (improvement 2, first half)

- [ ] 2 to 4 choices for every decision, different for design jobs where needed, and for every
      vague-word group.
- [ ] A choice such as "not decided yet" does not settle the point.
- [ ] Copied message: a one-line opening, numbered questions, lettered choices, "Other" last, then
      "Reply with the letters, for example: 1b, 2a, 3c". A tick box leaves choices out.
- [ ] The button says how many questions it copies.
- [ ] Choices can be edited, one per line.
- [ ] Tests: every decision, project type and vague group gives 2 to 4 choices; the top 7 questions
      of all examples have them; an edited choice is copied as edited.

### 2. Paste the answer codes (improvement 2 done)

- [ ] Copying remembers the list as it was sent; codes are read against that list.
- [ ] Codes work as "1b, 2a", "1B,2A", "1b2a", "1-b", and with text ("2d: three rounds"). Other lines
      are ordinary text.
- [ ] An answered point keeps its place, gets the new label and remembers the old one. The brief,
      deliverables and remaining questions update; typed fields, order and deletions survive.
- [ ] "Got the client's reply? Paste it here" sits next to the copy buttons, not only inside a tab,
      with a "What changed" list and the reply shown under the request.
- [ ] Tests: "1b 2a" updates the two matching points; reordering after copying still maps correctly;
      "9b" is reported as unmatched; "1a 1b" and "not decided" stay open; "3d render" fills nothing.

### 3. Free-text replies (improvement 1)

- [x] The same server route takes a reply (2 to 6,000 characters) with its open questions, behind the
      same origin, bot and usage checks.
- [x] The AI returns question number, label and quote (the quote is the answer shown). Code finds each quote in the reply and
      applies the existing rules. "I'll let you know" stays open.
- [x] AI down or limit reached: codes still apply, the text stays in the box with a message.
- [x] "Try a sample reply" on each example, with a saved AI answer.
- [x] Tests (the promise): on 3 pairs every answered point changes label with a quote found in the
      reply, and nothing else changes. A made-up quote is rejected. The same reply twice changes
      nothing. Messy replies ("ya 5 pages fine, 15k, no rush") and replies that repeat our questions
      work.
- [x] Run the 3 pairs against the real model and record the result.

Result on the real model (17 Dec, gemma-4-26b-a4b-it, `npm run record-examples`): 9 of 9 answers
across the 3 pairs, every quote found, nothing answered that the reply didn't answer.

### 4. Contradiction detector (improvement 3)

Rules in code: the same answer every time, and the promise is no false alarms.

- [x] Numbers: different counts of the same thing (pages, screens, revision rounds), in digits or
      words.
- [x] Dates: two deadlines that can't both be true, including "urgent" next to "no rush".
- [x] Budgets: two different figures, or a range next to a request for fixed-price quotes.
- [x] Platforms: "only X" next to another platform.
- [x] A count at the top ("1 contradiction") that jumps to it. The point turns Unclear, shows both
      quotes and asks which is correct, with both as choices. A reply is also compared with the request.
- [x] Safety net: a budget or deadline plainly in the text is never shown as Missing.
- [x] Tests: 5 seeded fixtures in our own words are found, including "three - four pages" against
      "2–3 pages". 5 clean ones give nothing, including "3 pages now, 2 more later", "our old site had
      10 pages, we want 5", "iOS first, Android later", "$500 plus $50 hosting" and "2 landing pages
      and 5 pages".
- [ ] Run it over the 20 study posts and contradictions written by someone else; read every hit.

Result (17 Dec): on the 20 study posts it flags 02 and 04 (range next to fixed price) and 06 ("three -
four pages" against "2–3 pages"). The study labelled 02's budget Confirmed. One false alarm (post 11,
a bid deadline against a completion date) and 8 from made-up ordinary sentences were fixed and kept
as tests. Contradictions written by someone else: not done yet.

### 5. Holds up without you

- [x] Typed text and the current result survive a refresh; Back goes to the start screen.
- [x] Retry keeps typed fields. "New request" gives an empty box.
- [x] Same action twice: the same request shows the saved result; the same reply changes nothing.
- [x] A damaged saved result can't crash the page, and any crash shows a "start again" screen.
- [x] "Clear all drafts" can be undone.
- [x] Not a request, or only symbols: a clear message. A file dropped outside the box doesn't leave
      the app.
- [x] Empty states: empty box, empty reply, no saved results, no questions left.
- [x] Nothing hangs: "Still working" after 10 s, a clear message at the time limit.
- [x] Removed points stay removed when the type changes; Undo restores only that point. A long AI
      reason is trimmed.

### 6. No walkthrough needed

- [x] One example that shows all three improvements in under a minute.
- [x] On phones, a shorter request box so results are on the first screen.
- [x] Add and delete deliverables.
- [x] Tab icon, a preview image for the shared link, our own "page not found" screen.
- [x] Browser tests of the whole journey on desktop and phone, with the accessibility scan.
- [ ] Friday night: friends try the reply step without help, on their own phones (one iPhone if
      possible), and write their feedback themselves; fix what they trip on.
- [ ] Optional: Syed does a 10-minute screen-reader pass (NVDA).
- [ ] Only if everything above is done: send the questions by WhatsApp or email.

### 7. Documentation and submission

- [ ] README: Round 3, the models, the limits, accuracy measured again (and why the study posts
      aren't included), the Node version. Fresh clone once more.
- [ ] New screenshots and demo GIF: the old ones will be wrong.
- [ ] README and PDF: a table of each promise, what was delivered, where to click and the test that
      proves it; architecture and the hardest problem; testing; known limits.
- [ ] Roadmap: what next, in what order, for whom, and what it would take.
- [ ] MIT licence. Repository description on GitHub (Syed's yes).
- [ ] `docs/submission/round3-form.md`: one block for each box in the form.

## Timetable (IST)

| By | Done |
|---|---|
| Thu 17, 2 AM | Part 0 live |
| Thu 17, noon | Part 1 |
| Thu 17, midnight | Parts 2 and 3 |
| Fri 18, noon | Part 4 |
| Fri 18, 8 PM | Part 5 |
| Fri 18, midnight | Part 6, friends try it |
| Sat 19, noon | Fix what they found. No more features |
| Sat 19, 6 PM | Part 7, last push |
| Sat 19, 8 PM | Submitted (the form closes at 11:59 PM, no extension) |

## Submitting, and after

- The form needs a Google sign-in; Syed fills it. Team name `Quanta` exactly, the same email as
  Rounds 1 and 2, the name as it should appear on the certificate.
- Open all three links in a private window first. Upload the PDF as a new Drive file, "Anyone with the
  link: Viewer".
- No pushes after 11:59 PM Saturday: judges see the repository as it is.
- Until results: open the live site once a day. Keep the repository, Vercel project, PDF and credits.

## Review focus

The five things most likely to bite a real user, each with a test in the part named.

1. A client sends our questions back with the answers (part 3).
2. Codes read against a reordered or edited list would answer the wrong question (part 2).
3. Ordinary words that look like codes ("3d", "2a.m.") must fill nothing (part 2).
4. A second reply must not duplicate points or overwrite text the user typed (part 3).
5. A refresh or an old saved result must never lose work or crash the page (part 5).
