# Accuracy on real job posts

Measured Fri 11 Dec 2026 on the 15 held-out posts from the Round 1 study (SPEC section 13),
model `deepseek-v4-flash`, prompt version 2, one run. Command:

```
npm run eval -- --set=held-out deepseek-v4-flash
```

| Measure | Result |
|---|---|
| Requests answered, valid on the first try | 15 of 15 |
| Labels matching the study's hand labels | 60 of 105 (57%) |
| Said Confirmed where the study said Missing | 2 of 105 |
| Median time (slowest) | 8.1 s (14.9 s) |

Matches by decision: budget 14/15, deadline 12/15, features 9/15, revisions 9/15,
definition of done 6/15, pages or screens 5/15, content owner 5/15.

## How to read it

Of the 45 differences, 35 are the app answering **Unclear** where the study said Confirmed or
Missing. It errs towards asking the client, and rarely claims something is settled when it isn't.

On the 5 tuning posts, one cause stands out: any vague word inside a quote ("simple", "clean",
"basic") turns Confirmed into Unclear, even when the quote lists concrete features. The AI also
sometimes returns an empty quote for something the post never mentions, and the app counts that
as a quote it could not find. For that reason no "invented quotes caught" figure is given here.

## Method

- The posts are public Freelancer.com listings: the client's brief plus the displayed budget.
  None contained names or contact details. Their text is not in this repository; the hand labels
  are (`tests/fixtures/requests/NN.expected.json`).
- Labels were coded in the study sheet on 9 December, before the product was built.
- A decision counts as Confirmed if the app shows any Confirmed item for it, else Unclear if it
  shows any Unclear item, else Missing.
- The 15 held-out posts were not used to write or change the prompt or rules.
