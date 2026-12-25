# Go through the ASVS list

Step 5 of `SKILL.md`, with the same `SKILL`, `STATE`, `RUN` and `WORK`.

Create the ledger once:

```bash
curl -fsSL -o "$WORK/asvs.csv" https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv
node "$SKILL/scripts/asvs.mjs" init --ledger "$STATE/asvs.json" --csv "$WORK/asvs.csv"
```

At each run:

```bash
node "$SKILL/scripts/asvs.mjs" plan --ledger "$STATE/asvs.json" --repo "$WORK/checkout" --out "$RUN/asvs"
node "$SKILL/scripts/asvs.mjs" merge --ledger "$STATE/asvs.json" --repo "$WORK/checkout" --out "$RUN/asvs" --results "$RUN/asvs-results"
```

1. **Plan.** In a full audit, add `--all`. In an incremental one, `plan` picks the requirements whose evidence changed, those that failed, those never answered, and those that a new feature makes applicable. Exit 10 means none.
2. **Review.** One agent per file of `$RUN/asvs/prompts/`, data line `=== REVIEW DATA ===`.
3. **Merge.** It refuses a `pass` or a `fail` whose quoted code is not in the file, corrects a wrong line number, and exits 3 when an answer is missing or refused. Plan again in `$RUN/asvs-2`, once, without `--all`. What is still refused stays `not_checked`, or keeps its last failure.
4. **Second check.** `plan` and `merge` again with `--second-check` and new directories. It gives each new `pass` and each new `fail` to another reviewer, who tries to prove it wrong: a wrong `pass` hides a flaw. An answer already confirmed on the same lines is not checked twice. When the two disagree, the second answer stays, and the report names the requirement.
5. **Summary.** This prints the coverage and the answers that changed since the previous commit:

```bash
node "$SKILL/scripts/asvs.mjs" summary --ledger "$STATE/asvs.json"
```

A failed requirement is a missing control, not always a flaw. Group the failures that one change would fix, and give each group a finding of its own, with one source `asvs` for each requirement. A failure that two reviewers do not both see gets the proposal "Decide".
