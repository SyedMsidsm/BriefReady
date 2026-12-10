# Accuracy on real job posts

Measured Fri 11 Dec 2026 on the 15 held-out posts from the Round 1 study (SPEC section 13),
model `deepseek-v4-flash`, prompt version 2. Command:

```
npm run eval -- --set=held-out deepseek-v4-flash
```

| Measure | First version (1 run) | Now (3 runs) |
|---|---|---|
| Labels matching the study's hand labels | 57% | **67% average** (66%, 70%, 66%) |
| Said Confirmed where the study said Missing, out of 105 | 2 | 1, 2, 1 |
| Requests answered | 15 of 15 | 15 of 15 in two runs, 14 in one (a 25 s timeout) |
| Median time | 8.1 s | 9.1 to 9.6 s |

The app falls back to a second model after a timeout; this script scores one model only.

| Decision | First version | Now (average of 3) |
|---|---|---|
| Budget | 14/15 | 13.7/15 |
| Features | 9/15 | 12.7/15 |
| Deadline | 12/15 | 11/15 |
| Definition of done | 6/15 | 11/15 |
| Revisions | 9/15 | 9.3/15 |
| Content owner | 5/15 | 8/15 |
| Pages or screens | 5/15 | 4.7/15 |

Pages or screens is the weakest: the study and the app draw the line between a named page and a
described one differently.

## What changed

1. A describing word ("simple", "clean", "modern") no longer turns a detailed sentence, 12 words
   or more, into Unclear. Hedges ("maybe"), amounts ("a few") and vague dates ("soon") still do.
2. An item the AI returns with no quote now counts as not mentioned, not as a made-up quote.

Rewording the AI's instructions was also tried, and dropped because it scored no better.

## Method

- The posts are public Freelancer.com listings: the client's brief plus the displayed budget.
  None contained names or contact details. Their text is not in this repository; the hand labels
  are (`tests/fixtures/requests/NN.expected.json`).
- Labels were coded in the study sheet on 9 December, before the product was built.
- A decision counts as Confirmed if the app shows any Confirmed item for it, else Unclear if it
  shows any Unclear item, else Missing.
- The changes were designed and checked on the other 5 posts (the tuning set). The first run's
  differences on the 15 had been printed before the changes were made, so those 15 are not
  perfectly unseen.
