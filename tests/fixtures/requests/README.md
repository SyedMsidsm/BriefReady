# Labelled requests

Each `NAME.txt` has a `NAME.expected.json` with the expected label for the 7 core decisions.
Run `npm run eval` to score the models on all of them.

`synthetic-*` files are **made up and labelled by AI** (Claude) so the scoring script could be
built and the models compared. They are not the study posts, and their scores must not be
reported as the product's accuracy.

To add a study post: remove names, company names and contact details, then save it as
`01.txt` with `01.expected.json` (SPEC section 13).
