# Have every row read again

Step 9 of `SKILL.md`, with the same `SKILL`, `STATE`, `RUN` and `WORK`. You wrote the rows from the words of several reviewers: a condition gets lost, a fix forgets a path. A reader who took no part in the review judges each row, before the user sees it.

```bash
node "$SKILL/scripts/finalCheck.mjs" plan --state "$STATE" --run "$RUN" --repo "$WORK/checkout"
node "$SKILL/scripts/finalCheck.mjs" merge --state "$STATE" --run "$RUN" --repo "$WORK/checkout" --round <n>
```

1. **Plan.** Exit 3: rows are not proven, correct them first. Exit 10: every row was read again.
2. **Read.** One agent per file of `$RUN/final-check-<n>/prompts/`, replies in `$RUN/final-check-<n>-results/`.
3. **Merge.** It prints one line per remark: the row claims more than its proof, its fix forgets a path or breaks something, or it holds several changes. Exit 3: start once more each prompt that has no valid reply, and merge again. First move its bad reply, if there is one, to `$RUN/declined/`, and delete it from there when the second one is good.
4. **Correct.** Read `state.json` again first: the merge has just written `final_check` in it, and you must keep it. For each remark, open the code, then correct the row or split it. The code decides: leave a row that is right as it is, and give it "Decide" now if it was an "Issue".
5. **Do steps 1 to 3 a second time.** `plan` takes only the rows whose text changed.

**After the second round, change no text any more**: nobody would read it again. A row that keeps a remark cannot be an "Issue": give it "Decide", with a question that settles the remark. The report shows the remark next to the row, and the answer of the user then settles it.
