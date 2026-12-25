# Look for lost or wrong data

Step 6 of `SKILL.md`, with the same `SKILL`, `RUN` and `WORK`. The reviewers of step 4 look for an attacker, so they leave out the double entry after a lost reply, or the unreadable amount that becomes zero.

After the merge of step 4:

```bash
node "$SKILL/scripts/dataReview.mjs" plan --run "$RUN" --repo "$WORK/checkout"
node "$SKILL/scripts/dataReview.mjs" merge --run "$RUN" --repo "$WORK/checkout"
```

1. **Review.** One agent per file of `$RUN/data/prompts/`, replies in `$RUN/data-results/`. Exit 10 of `plan`: no file changed, there is nothing to review.
2. **Second check.** Both commands again with `--second-check`: another reviewer tries to prove each problem wrong. The prompts are in `$RUN/data-check/prompts/`, the replies go in `$RUN/data-check-results/`. It can lower a severity, never raise it.

Exit 3 of `merge`: start once more each prompt that has no valid reply, and merge again. First move its bad reply, if there is one, to `$RUN/declined/`, and delete it from there when the second one is good. A problem whose quoted code is not in the file stays out, and the report names it.

The result is `$RUN/data.json`. Each problem that is not `refuted` can become a finding, with the source `data`, its id (`D-001`) and the severity of this file. Read `notes` too: it says what the reviewer could not decide.
