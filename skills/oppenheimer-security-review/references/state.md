# What is kept between two runs

`STATE` holds `baseline.json` (Cloudflare), `asvs.json` (the checklist), `threat-model.md`, `accepted.md`, `reports/` and `state.json`:

- `repository` — `owner/name`, or the absolute path of the local repository
- `language` — `fr` or `en`: the rows, the report and the issues
- `last_commit`, `last_run_at`, `last_full_at` (start of the last full audit that went to its end), `next_id`, `trigger_label`
- `current_run` — `path`, `kind` (`full`, `incremental`), `commit`, `work`, `agents` (started so far in this session), while a run is not finished
- `findings` — `id`, `severity`, `title` (90 characters at most), `consequence`, `effort`, `proposal`, `fix`, `question`, `decision` (the answer of the user, with its date), `first_seen`, `status` (`open`, `accepted`, `false_alarm`, `revoked`, `fixed`), and:
  - `evidence` — list of `file`, `line`, `quote`
  - `sources` — list of `kind`, `id`, `run` (name of the directory). `review`: id of `final.json`. `data`: id of `data.json`, such as `D-001`. `asvs`: requirement, without `run`. `advisory`: GHSA or CVE id. `github`: name of a check of `github.json`. `secret`, with `rule`, `file`, `commit` in the field `secret`. `person`: who said it
  - `issue` (address), `issue_state` (`waiting`, or `back` in the table), `note`
  - `final_check` — written by `finalCheck.mjs`, never by you: the answer of the last reader, tied to the exact text of the row. A change of `title`, `consequence`, `fix` or `evidence` cancels it
  - `fixed_at`, `fix_evidence` — the lines of the fix, or `{"file": "…", "deleted": true}`
- `gaps` — `what`, `since`: something that this audit should have done and did not. The report is then `partial`. Remove an entry when a later run did it. The script finds alone the steps, prompts and checks that are missing: do not repeat them
- `limits` — sentences: something that this skill never does, or that the user chose to leave out. The report stays `complete`
- `assumptions`, `seen_again` — sentences for the report

Dates are `YYYY-MM-DD`. `first_seen` and `fixed_at` are the date of the run.

The script also keeps `last-full.json`: what the last full audit did not do. Each later run repeats it.

## Example of a finding

```json
{
  "id": "SEC-7",
  "severity": "high",
  "title": "The CSV export gives the invoice of another company",
  "consequence": "Any signed-in person who changes the number in the address downloads the invoice of another customer.",
  "evidence": [{ "file": "src/exportInvoice.ts", "line": 13, "quote": "const invoice = await db.invoice.findUnique({ where: { id } });" }],
  "sources": [
    { "kind": "review", "id": "F-0a1b2c3d4e", "run": "20261225T080000Z" },
    { "kind": "asvs", "id": "V8.2.2" }
  ],
  "fix": "Filter by the company of the session, like `src/getInvoice.ts:14`.",
  "effort": "small",
  "proposal": "issue",
  "question": "",
  "issue": "",
  "first_seen": "2026-12-25",
  "status": "open"
}
```

## The proof that the report shows

`scripts/proof.mjs` works it out from the sources. You cannot set it.

| Proof | When |
|-------|------|
| Read twice | The second check of `final.json` says `confirmed`, without a condition outside the code, or it is in `primitives`. Same rule for `data.json`: `confirmed`, and an empty `depends_on`. Without such a source: every ASVS requirement of the finding failed for two reviewers |
| Tool | The advisory, the secret or the GitHub answer is in the file that the tool wrote. It proves the fact, not the consequence. A reviewer who is not confirmed takes this level away |
| To confirm | Everything else: one reviewer, two reviewers who disagree, a fact outside the code, a person, no source |

A finding "To confirm" always needs a `question`, the one fact that would settle it. It cannot have the proposal "Issue" without a `decision` of the user. Same rule for a row that keeps a remark of the last reader. One quote must come from a file that the source names.

A finding of an older version of this skill can lack `evidence` or `sources`. Read its code again and add the quote. If no reviewer of this run reports it, leave `sources` empty.
