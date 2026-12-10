# Labelled requests

Each `NAME.txt` has a `NAME.expected.json` with the expected label for the 7 core decisions.
Run `npm run eval` to score the models on all of them.

`synthetic-*` files are **made up and labelled by AI** (Claude) so the scoring script could be
built and the models compared. They are not the study posts, and their scores must not be
reported as the product's accuracy.

`01`–`20` are the study posts (SPEC section 13). Their hand labels are committed; their text
(`01.txt` and so on) is other people's writing, so it stays out of git. To restore it, save each
brief from the study sheet's link, with its listed budget, removing any names or contact details.
Results are in `docs/eval-results.md`.
