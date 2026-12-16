# Model bake-off

## Current choice (Thu 17 Dec 2026)

**Main: `gemma-4-26b-a4b-it`. Backups, in order: `glm-5.2`, then `qwen3.8-27b`.** Adaption no longer
offers the earlier main model, `deepseek-v4-flash` (404 model_not_found).

One run each on the 15 held-out study posts, 12 s limit per call
(`npm run eval -- --set=held-out <models>`):

| Model | Answered | Valid first try | Quotes verified | Invented quotes caught | Label agreement | Said Confirmed when Missing | Median time | Slowest |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **gemma-4-26b-a4b-it** | 15/15 | 15/15 | 98% | 2 | 89/105 (85%) | 0 | 1.9 s | 4.1 s |
| **glm-5.2** | 15/15 | 15/15 | 100% | 0 | 93/105 (89%) | 0 | 5.9 s | 8.4 s |
| **qwen3.8-27b** | 15/15 | 15/15 | 99% | 1 | 92/105 (88%) | 0 | 5.6 s | 8.0 s |
| deepseek-v4.1-flash-1017 | 15/15 | 15/15 | 100% | 0 | 92/105 (88%) | 0 | 4.3 s | 9.8 s |
| qwen4-35b-a3b | 15/15 | 15/15 | 99% | 1 | 90/105 (86%) | 1 | 1.2 s | 1.6 s |
| glm-5.3-flash | 15/15 | 15/15 | 100% | 0 | 89/105 (85%) | 0 | 4.1 s | 7.4 s |
| qwen3.5-397b | 11/15 | 11/15 | 97% | 3 | 63/105 (60%) | 0 | 10.0 s | 12.0 s |

- `gemma-4-26b-a4b-it` scored 82% in two more runs, so differences of a few points are noise. It
  stays first because it is fast and already answered for the live site.
- The backups come from two other families, and both stayed well inside the 12 s limit.
- `gemma-4-31b-it` was not run again: it is the same family as the main model.
- If Adaption itself is down, all three are down, and the app shows the rule-based check. If it
  limits us (429), the app says the AI is busy.

## First choice (Thu 10 Dec 2026)

**Main model: `deepseek-v4-flash`. Backup: `gemma-4-26b-a4b-it`.** Both run on Adaption.

> **Provisional.** These scores come from 5 made-up requests written and labelled by AI
> (`tests/fixtures/requests/synthetic-*`), not from the study posts. They are good enough to
> choose a model, but they are not a measure of the product's accuracy.

## Results

Prompt version 2, one request at a time, 25 s limit per call (`npm run eval`).

| Model | Answered | Valid first try | Quotes verified | Invented quotes caught | Label agreement | Median time | Slowest |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **deepseek-v4-flash** | 5/5 | 5/5 | 96% | 1 | 34/35 (97%) | 4.3 s | 5.2 s |
| glm-5.3-flash | 5/5 | 5/5 | 100% | 0 | 34/35 (97%) | 11.7 s | 17.8 s |
| **gemma-4-26b-a4b-it** | 5/5 | 5/5 | 96% | 1 | 33/35 (94%) | 1.6 s | 9.6 s |
| glm-5.2 | 5/5 | 5/5 | 100% | 0 | 33/35 (94%) | 8.3 s | 13.2 s |
| gemma-4-31b-it | 5/5 | 5/5 | 100% | 0 | 32/35 (91%) | 3.1 s | 4.2 s |
| qwen3.8-27b | 5/5 | 5/5 | 100% | 0 | 29/35 (83%) | 4.0 s | 8.5 s |

`qwen3.5-397b`, the first default, was left out of this run: it passed the 25 s limit on a
1,100-character request.

## Why these two

- **Main:** `deepseek-v4-flash` ties for the highest agreement and is more than twice as fast
  as the model it ties with.
- **Backup:** `gemma-4-26b-a4b-it` comes from a different model family and has the lowest
  median time, which matters because the user has already waited by the time it is used.
  Checked with the main model deliberately broken: it answered a 5,957-character request in 4.8 s.

## Checked again on real posts (Fri 11 Dec)

The 5 tuning posts from the study, one run per model:

| Model | Answered | Label agreement | Median time | Slowest |
| --- | --- | --- | --- | --- |
| glm-5.3-flash | 5/5 | 28/35 (80%) | 14.7 s | 19.4 s |
| **deepseek-v4-flash** | 5/5 | 27/35 (77%) | 5.9 s | 9.9 s |
| **gemma-4-26b-a4b-it** | 5/5 | 26/35 (74%) | 4.0 s | 20.0 s |
| glm-5.2 | 5/5 | 25/35 (71%) | 8.3 s | 11.9 s |
| qwen3.8-27b | 5/5 | 25/35 (71%) | 5.6 s | 6.3 s |
| gemma-4-31b-it | 5/5 | 23/35 (66%) | 7.8 s | 8.9 s |
| qwen3.5-397b | 4/5 | 21/35 (60%) | 13.0 s | 25.0 s |

The choice stands. One run of 5 posts can't separate 80% from 77%, and `glm-5.3-flash` makes the
user wait more than twice as long. Most models missed the same points, which is why the fix was
in the code rules (`eval-results.md`).

## Change from the plan

The plan had Claude as the second provider. The backup is a second Adaption model instead, so
there is no separate paid API. The limit of that choice: if Adaption itself is down, both
models are down, and the app shows the rule-based check.

## Known limit

Adaption rate-limits requests (HTTP 429). Running six or seven models at once triggered it
often. When it happens in the app, the backup is tried, then the rule-based check.

## Not measured

Cost per analysis.
