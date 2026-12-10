# Model bake-off (Thu 10 Dec 2026)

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

## Change from the plan

The plan had Claude as the second provider. The backup is a second Adaption model instead, so
there is no separate paid API. The limit of that choice: if Adaption itself is down, both
models are down, and the app shows the rule-based check.

## Known limit

Adaption rate-limits requests (HTTP 429). Running six or seven models at once triggered it
often. When it happens in the app, the backup is tried, then the rule-based check.

## Not measured

Cost per analysis.
