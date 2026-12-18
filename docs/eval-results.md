# Accuracy on real job posts

## Final code, 19 Dec 2026: 84%

One run of `gemma-4-26b-a4b-it` on the same 15 held-out posts after all Round 3 changes: 88 of 105
labels match (84%), 0 said Confirmed where the label said Missing, 98% of the AI's quotes were in
the text (2 made-up quotes caught), 15 of 15 answered, median 1.9 s, slowest 3.2 s. The misses are
mostly pages, features and deadlines marked Unclear by the app where the hand label said Confirmed.
Post 02's budget is one of them: the study labelled it Confirmed and the app says Unclear because
the post also gives a range next to a fixed-price request.

## Earlier: 83% (main model `gemma-4-26b-a4b-it`)

Measured Thu 17 Dec 2026, after the main model `deepseek-v4-flash` stopped being offered, three
runs on the same 15 held-out posts with a 12 second limit per call:

| Measure | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Labels matching the hand labels | 85% | 82% | 82% |
| Said Confirmed where the label said Missing, out of 105 | 0 | 0 | 0 |
| AI quotes found in the text | 98% | 99% | 99% |
| Made-up quotes caught | 2 | 1 | 1 |
| Requests answered | 15 of 15 | 15 of 15 | 15 of 15 |
| Median time | 1.9 s | 1.9 s | 1.9 s |

Later on 17 Dec two rules were added (pages are Confirmed only when named or counted, and
"eventually" counts as vague) and a mention of a logo or fonts is now shown. One run afterwards:
86 of 105 (82%), no false Confirmed.

## With `deepseek-v4-flash`: 82%

Measured Fri 11 Dec 2026, after the code review fixes (commit `8b4182c`), three runs on the 15
held-out posts:

| Measure | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Labels matching the hand labels | 82% | 84% | 80% |
| Said Confirmed where the label said Missing, out of 105 | 0 | 0 | 0 |
| AI quotes found in the text | 98% | 99% | 100% |
| Made-up quotes caught | 3 | 2 | 0 |
| Requests answered | 15 of 15 | 15 of 15 | 15 of 15 |
| Median time | 9.0 s | 9.6 s | 9.2 s |

The sections below are the earlier measurements that led here.

## First measurements

Measured Fri 11 Dec 2026 on the 15 held-out posts from the Round 1 study (SPEC section 13),
model `deepseek-v4-flash`, prompt version 2. Command:

```
npm run eval -- --set=held-out deepseek-v4-flash
```

| Measure | First version (1 run) | Now (3 runs) |
|---|---|---|
| Labels matching the study's hand labels | 57% | **77% average** (77%, 80%, 74%) |
| Said Confirmed where the study said Missing, out of 105 | 2 | 1, 0, 1 |
| Requests answered | 15 of 15 | 15 of 15 every time |
| Median time | 8.1 s | 8.6 to 9.5 s |

| Decision | First version | Now (average of 3) |
|---|---|---|
| Budget | 14/15 | 14/15 |
| Features | 9/15 | 13/15 |
| Content owner | 5/15 | 12/15 |
| Deadline | 12/15 | 11.7/15 |
| Definition of done | 6/15 | 10.7/15 |
| Revisions | 9/15 | 10/15 |
| Pages or screens | 5/15 | 9.7/15 |

## What changed

All of these are rules in code, applied after the AI answers:

1. A describing word ("simple", "clean", "modern") no longer turns a detailed sentence, 12 words
   or more, into Unclear. Hedges ("maybe"), amounts ("a few") and vague dates ("soon") still do.
2. An item the AI returns with no quote counts as not mentioned, not as a made-up quote.
3. A range of pages ("3–5 pages") is Unclear.
4. A listed price is Unclear if the client also says the price is open ("open to proposals").
5. "Content owner" counts only if the quoted words say who has or supplies the content.
6. For an app with clear features but no list of screens, screens are Unclear, not Missing.

The first two took the score from 57% to 67%, and the other four to 77%. Rewording the AI's
instructions was also tried, and dropped because it scored no better. So was changing the model
(`model-bakeoff.md`).

## Method

- The posts are public Freelancer.com listings: the client's brief plus the displayed budget.
  None contained names or contact details. Their text is not in this repository; the hand labels
  are (`tests/fixtures/requests/NN.expected.json`).
- The team leader labelled the posts, with some help from AI, on 9 December, before the product
  was built.
- A decision counts as Confirmed if the app shows any Confirmed item for it, else Unclear if it
  shows any Unclear item, else Missing.
- The rules were designed from mistakes on the other 5 posts (the tuning set). But the 15 had
  already been scored, and their differences listed once, before the rules were written. They
  are not perfectly unseen, so read 77% as a little optimistic.

## Check on 15 new posts

Fetched on 11 December, after the rules were finished: the first 8 website and 7 app posts in
Freelancer.com's listing order, skipping testing, sales, SEO, audit and bug-fix jobs, reposts,
and very short or long posts. They were labelled before the app saw them, **by the AI coding
assistant that wrote the rules, not by a person**. No code was changed afterwards.

| Measure | 3 runs |
|---|---|
| Labels matching | **69% average** (70%, 71%, 65%) |
| Said Confirmed where the label said Missing | 0, 0, 0 |
| Requests answered | 45 of 45 |
| Median time | 5.4 to 6.8 s |

## Fix for invented points

The new posts showed a fault: the AI sometimes adds a deadline or revisions point the client
never mentioned ("No deadline mentioned"), pins an unrelated sentence on it, and the app showed
it as Unclear. Now such a point is dropped when the quoted words aren't about time or changes
and the AI's own summary says nothing was mentioned.

One set of AI answers, scored with the rules before and after:

| Posts | Before | After |
|---|---|---|
| 15 held-out study posts | 77% | **80%** |
| 15 new posts | 71% | **84%** |

No point that the labels say was mentioned is lost. The new posts are where the fault was found,
so 84% is not a score on unseen posts; 69% above is. In this set of answers, before and after,
one new post showed Confirmed where the label said Missing (a sentence about owning the source
code, read as saying who supplies the content).
