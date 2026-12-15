# Posting findings inline on the PR (`--post`)

Optional last-mile step. Argus is read-only by default; `--post` (or "poste les findings sur la PR") publishes them as **inline review comments** via `gh`. This is the step the user otherwise does by hand on nearly every review.

**Posting publishes to GitHub — outward-facing. Resolve the target PR# yourself and announce it** ("posting to PR #<N>") — an explicit number in the prompt wins; otherwise auto-resolve from the branch (§Resolve target). Ask the user **only** when no open PR exists or several candidates match — making the user re-run with the number is the friction this skill exists to remove.

**Review event maps to the verdict** (§Review event): `REQUEST_CHANGES` when the verdict is `blocking` or `needs-attention` (any critical or warning), `COMMENT` for a `pass` with nits or incomplete coverage, and **`APPROVE` only when the review is genuinely empty and complete** (§Review event — the user wants the merge green-lit in that case).

## Language — English only, mechanically enforced

Every string argus posts is **English**: the review body, its header, the verdict word, the counts table, severity words, relocation/snap notes, and every inline comment — regardless of the repo's language, the PR's language, the language of `CLAUDE.md` / `AGENTS.md`, or the language a reviewer replied in. A French reviewer reply is translated by the parent before posting, never forwarded.

- Quotes use straight double quotes or backticks. `« »` appear **only** inside a verbatim quote of a French codebase or UI string, itself in backticks (`` `« Expiré »` ``).
- Domain nouns use the **code identifier**, not its French form: `invoice` (not "the facture"), `supplier` (not "a fournisseur").
- **Mechanical pre-post check (blocking):** for the review `body` and every `comments[].body`, strip backtick spans and quoted spans, then reject the payload if the remainder contains an accented character (`[àâäçéèêëîïôöùûüœÀ-Ý]`) or ≥3 French stop-words (`le la les des une du et est pas dans pour avec sur ne que qui sont être cette`). Rewrite in English and re-check before posting — never ship the payload that failed.

## The one mechanism: a single PR *review* with inline comments

Each finding is an **inline comment anchored at its `file:line`**, all carried in the `comments[]` array of **one** PR review created via:

```
gh api repos/<owner>/<repo>/pulls/<PR#>/reviews --method POST --input <payload>.json
```

The review `body` is a **concise summary only** — verdict + counts table + any findings that genuinely cannot be anchored (file-level or off-diff). It is **not** the rendered report.

**Hard ban — never do these when there are findings to anchor:**

- ❌ `gh pr comment` / `gh api .../issues/<PR#>/comments` — posts a single conversation-tab blob, not inline. This is the exact "one big comment, not visual" failure the user rejected.
- ❌ Dumping the full rendered report (`report-format.md` output) into the review `body`. The body is a summary; the findings live inline.
- ❌ Posting inline **and also** a full-report issue comment. One review, inline. Nothing else.
- ❌ Posting comments **one by one** — each standalone `POST .../pulls/<PR>/comments` mints its own empty single-comment review in the timeline. Build the full `comments[]` array and submit **one** review request (real incident on project B: 9 empty single-comment reviews, 13 timeline entries for one run). Sole exception: §File-level anchors.
- ❌ Submitting **placeholder / probe / "in progress" reviews** — never create a review to test permissions, reserve a spot, or stream progress; those entries are permanent timeline pollution (real incidents: on project A, three "Argus review — in progress…" placeholders before the real review, and on another PR two "(permission probe — ignore)" reviews left visible; on project B, two "permission-check artifact" reviews). If a PENDING review was created by accident, delete it (`gh api -X DELETE repos/<o>/<r>/pulls/<PR>/reviews/<id>`) before the run ends; a submitted one cannot be deleted — which is why it must never be submitted.

A `pass` with **zero** findings does **not** use `gh pr comment` — submit an `APPROVE` review (or `COMMENT` when an `APPROVE` condition fails, §Review event) via the reviews API with a one-line summary body and an empty `comments[]`. `gh pr comment` is the documented last resort only if *not a single finding* could be anchored inline (rare — say so explicitly in the report).

## Defaults (match the user's standing preference)

- **Post surviving findings at all severities.** Anchor surviving nits inline with the `[nit]` prefix unless the user requested only warnings and criticals. Complete the same evidence filtering and required arbitration even when the user requests fewer severities.
- **Inline at `file:line`** for every finding whose line is commentable on the PR diff (see line-validation below). Findings with no line (file-level) or whose line is off-diff → post as a **file-level comment** on that file (§File-level anchors) so they still get a resolvable thread; fall back to a review-body bullet only when the file itself is absent from the diff — and never collapse the whole set into the body because a few don't anchor.
- One review per run carrying all inline comments + the concise summary body.
- **Review event derives from the verdict** (see §Review event) — `REQUEST_CHANGES` on blocking/needs-attention, `APPROVE` only when all approval conditions hold, `COMMENT` otherwise.

## Review event

**Posting prerequisite.** When the specification workflow requires arbitration, publish only after a valid disposition for every group and a coverage result. If arbitration is unavailable or incomplete, keep the review local. A valid arbitration may identify incomplete coverage without preventing publication of its evidenced findings.

The submitted review's `event` mirrors the Argus verdict so the PR's review state reflects the outcome — a PR with real findings ends up in GitHub's **"Changes requested"** state, a clean one gets **approved**, not a neutral comment:

| Verdict (from SKILL.md verdict rules)        | Findings           | `event`            | GitHub state      |
| -------------------------------------------- | ------------------ | ------------------ | ----------------- |
| `blocking` (≥1 critical)                     | critical/warning   | `REQUEST_CHANGES`  | Changes requested |
| `needs-attention` (≥1 warning, no critical)  | critical/warning   | `REQUEST_CHANGES`  | Changes requested |
| `pass`                                       | nits only          | `COMMENT`          | Commented         |
| `pass`                                       | zero findings, but the review is incomplete or a warning/critical is represented by an unresolved thread | `COMMENT` | Commented |
| `pass`                                       | **zero findings, review complete, no warning/critical represented by an unresolved thread** | `APPROVE` | Approved |

- **Derive the event from the FINAL posted set, never the pre-posting report.** After semantic dedupe and line-validation, recount severities across the kept findings (`comments[]` + file-level anchors + body bullets) and map that recount to the event. A warning already represented by an existing thread no longer raises the event to `REQUEST_CHANGES`; when that thread is unresolved, the event is `COMMENT`, never `APPROVE` (real incidents: on project B the sole warning was folded into gemini's thread, only nits were posted, yet the review went `REQUEST_CHANGES`; on several PRs of both projects warnings were posted under `COMMENT`).
- **Approval requires** zero final findings of any severity, a complete review under SKILL.md §Completeness and confidence, and no warning or critical represented by an existing unresolved thread. Otherwise a final `pass` is a `COMMENT`. Name coverage gaps in the body.
- The user opts into both ends — Request changes once findings are uploaded, Approve when there is nothing to flag. Do not silently downgrade a blocking/needs-attention review to `COMMENT`, and do not withhold the approve when all approval conditions hold.
- A `REQUEST_CHANGES` review can later be dismissed by the human if they disagree; that is expected and fine.
- An `APPROVE` review carries no inline comments (there are none) — submit it with just the summary body via the reviews API (§Build the review payload), not `gh pr comment`.
- **The event is computed, never narrated.** It comes from the FINAL posted `comments[]` of this one review request. Sentences describing the event are banned in the body — never "posted as a comment, not an approval or change request", never "Review event is COMMENT only", never any explanation of why the state is what it is. The state *is* the statement.
- **Never submit a second review to change the state**, and never submit a review with an empty `body` AND empty `comments[]` — an empty placeholder used to flip the PR into `CHANGES_REQUESTED`/`APPROVED` afterwards is timeline pollution and is banned (real incidents on project A: two empty `CHANGES_REQUESTED`, one empty `APPROVED`). One run = one timeline entry.
- **`APPROVE` always carries a one-line body** (verdict + coverage), never an empty one. Praise bodies ("Good job !") and meta-narration bodies ("Revue reformulée — …", "findings from the previous summary reposted below") are banned entirely (real incident on project A: 3 timeline entries for one run).
- **`APPROVE` sets the review state only — never merge.** Do not run `gh pr merge` (nor `--auto`, nor enable auto-merge). The skill approves; the human merges. If branch protection requires the approval to unblock the merge, that is the human's action afterward, not Argus's.

## Resolve target

```bash
OWNER_REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)   # current repo; override explicitly only for cross-repo posting
PR=<PR#>                                            # explicit arg, or:
PR=$(gh pr view <branch> --json number -q .number) # current/named branch → its open PR
HEAD_SHA=$(gh pr view "$PR" --repo "$OWNER_REPO" --json headRefOid -q .headRefOid)
```

If no PR exists for the branch, tell the user (offer to `gh pr create`) — do not invent a PR number.

## Line-validation — make findings actually land inline

GitHub rejects (422) an inline comment whose `line` is not part of the PR diff on the RIGHT side. Reviewers report lines in the new file; many land on context outside a hunk. **Validate deterministically before posting** so findings anchor instead of silently flooding the body.

Build the commentable line set per file from the **already-precomputed diff** (do not re-run `git diff` — reuse the patch from procedure step 2). Each hunk header `@@ -a,b +c,d @@` means the RIGHT side spans lines `c … c+d-1`:

```bash
# commentable RIGHT-side lines per file, from the saved patch in the run's scratch dir
# ($ARGUS_TMP = the mktemp -d path from procedure step 2 — repeat it literally, env doesn't persist)
awk '
  /^\+\+\+ b\// { f=substr($0,7); next }
  /^@@/ { split($3,a,","); ln=substr(a[1],2)+0; inhunk=1; next }
  inhunk && /^[+ ]/ { print f":"ln; ln++ }
  inhunk && /^-/ { next }
  /^diff |^index |^--- / { inhunk=0 }
' "$ARGUS_TMP/diff.patch" | sort -u > "$ARGUS_TMP/commentable.txt"
```

For each kept finding:
1. If `path:line` ∈ commentable set → inline comment.
2. Else if another changed line of the same hunk is close (±3) → snap `line` to it and keep inline (note the snap in the body).
3. Else → off-diff: post **that one finding** as a file-level comment after the review is submitted (§File-level anchors). Only if its file is entirely absent from the diff → summary-body bullet. Do not move the others.

## File-level anchors for off-diff findings

Body-folded findings get no thread, so nobody can reply to or resolve them (real gap on project B: 2 warnings folded into the body, untrackable). For a finding whose line is off-diff but whose **file is part of the diff**, post a file-level review comment right after the review is submitted:

```bash
gh api "repos/$OWNER_REPO/pulls/$PR/comments" --method POST \
  -f body="**[warning] section** — <evidence>. <fix>" \
  -f commit_id="$HEAD_SHA" -f path="<file>" -f subject_type="file"
```

- This is the **one sanctioned exception** to the no-one-by-one rule: a handful of deliberate file-level threads, not an unbatched fallback for findings that could anchor inline.
- Count these in the body's counts table like any posted finding; do not also list them as "off-diff" bullets — they have threads now.
- File absent from the diff entirely → summary-body bullet, the true last resort.

## Build the review payload

Map each anchored finding to a comment object: `path`, `line`, `side: "RIGHT"`, `body`. For a multi-line finding add `start_line` + `start_side: "RIGHT"` (start) alongside `line` (end). Compose one review; set `event` from the verdict per §Review event (`REQUEST_CHANGES` for the blocking/needs-attention example below, `COMMENT` for a nits-only/pass run):

```json
{
  "commit_id": "<HEAD_SHA>",
  "event": "REQUEST_CHANGES",
  "body": "## Argus — <verdict> · <confidence>\n\n<counts table>\n\n**Coverage:** apps/server 14 files · 0 findings — apps/web 12 files · 3 findings\n\n**Off-diff / file-level findings**\n- `path` — <evidence>. <fix>",
  "comments": [
    { "path": "apps/web/src/features/ratings/ratings-section.tsx", "line": 13, "side": "RIGHT",
      "body": "**[critical] regression** — `[...ratings, ...ratings]` double-counts every rating; the `(… ratings)` counter is inflated. Use `ratings` directly." },
    { "path": "apps/web/src/features/loans/loan-details-formatters.ts", "line": 42, "side": "RIGHT",
      "body": "**[nit] conventions** — `as` cast is banned by `AGENTS.md:41` (\"No type casting\"). Annotate the return type or use a type guard." },
    { "path": "apps/web/src/features/loans/loan-card.tsx", "line": 18, "side": "RIGHT",
      "body": "**[nit] quality** — The status chip leaves a trailing separator when no label is supplied. Render the separator with the label." }
  ]
}
```

- **Comment body convention:** `**[severity] section** — <evidence>. <recommendation>` when `recommendation` is non-empty; otherwise post `**[severity] section** — <evidence>.` with no generic investigation request or dangling fix sentence. Evidence plus the verified fix, when available; no preamble, English only (§Language). Severity words are **exactly** `critical`, `warning`, `nit` — never `major`/`minor`/`MINOR`, never uppercase variants, and there is **no "low confidence" tier**: a low-confidence finding is either evidenced or dropped. **Never expose the internal fan-out** — no "the logic reviewer rated this critical", no confidence levels, no `<sub>Raised independently by …</sub>` footers; the finding stands on its evidence alone.
- **Hard word caps:** a `nit` comment ≤ 60 words, a `warning`/`critical` comment ≤ 120 words (one evidence sentence + one fix sentence is the target); the body ≤ ~150 words. A comment that needs 200 words is not a `nit`. If a body would be truncated, **fail the post and rewrite** — never ship a sentence cut mid-word (real drift on project A: 179 words average, 329 max, one comment truncated mid-word).
- **Unverified gaps and questions are not findings.** Reviewer `notes[]` entries — "screenshot `<url>` not rendered", "could not verify X", or unresolved questions — never appear in `comments[]` nor in the counts table (real incidents on project B: "fidelity unverified" counted as nits). Render gaps as one short `Unverified: …` line and useful questions as the `Open questions:` line.

### Review body — exhaustive contents

The posted body is, in this order and **nothing else**:

1. the verdict line (`## Argus — <verdict> · <confidence>`);
2. the counts table;
3. at most one `Unverified: …` line for concrete gaps, including unavailable specification coverage or required verification. Keep intent access and review mechanics local;
4. the **coverage line** — per top-level dir of the diff, file count + finding count, scoped from the file list, never from the PR title; when review coverage is incomplete, it also names affected paths or criteria (a fact, not an explanation of the event). **Mandatory**, including on a one-finding review: a review that touched only a JSDoc block and said nothing about the 3 locale files in the same diff is a coverage bug (real incident on project A);
5. off-diff / file-level bullets, when any;
6. on a re-run, the opener `N previous findings resolved · M still open · K withdrawn`;
7. at most one `Open questions:` line (max 2 questions).

No prose walkthrough, no per-finding commentary, no meta-narration (real drift on project A).

### Deny-list — mechanical check on the body and every comment

Reject and rewrite the payload if any of these appears (case-insensitive): `reviewer`, `reviewers`, `verifier`, `adversarial`, `confidence:`, `dropped`, `demoted`, `raised independently`, `flagged independently`, `verified clean`, `holds up`, `checks out`, `what was verified`, `in this session`, or an internal finding id (`logic-2`, `ARCH-2`, `<section>.<category>.<slug>`). These leak the internal fan-out and the internal report into a public review (real incidents: "What was verified as safe", a `| Claim | Why it died |` table of dropped warnings, "6/6 reviewers ok" / "Demoted to a nit by verification" / "bun typecheck passes… 105 pass / 0 fail"). Test-run and typecheck claims are also banned — argus does not run the suite.

## Dedupe against ALL existing threads — humans and bots, not just argus re-runs

Pull every existing comment on the PR before posting. In the specification workflow, pass relevant threads to the arbiter so evidence in replies can be checked before posting. Include inline review comments and conversation comments from **all authors**.

```bash
gh api "repos/$OWNER_REPO/pulls/$PR/comments" --paginate --jq '.[] | "\(.user.login) \(.path):\(.line) :: \(.body)"'
gh api "repos/$OWNER_REPO/issues/$PR/comments" --paginate --jq '.[] | "\(.user.login) :: \(.body)"'
```

Then for each finding:

1. **Same `path:line` already commented (any author)** → treat it as a duplicate candidate, then compare the root cause, harmful consequence, and corrective action. Skip only when all three match; keep independently actionable defects separate.
2. **Same issue already raised by anyone** → do not repost it when root cause, consequence, and correction match, even if the title or anchor differs. If Argus adds material evidence for that same cause, reply in the existing thread ("extends @user's point above: …"). If the consequence or corrective action is independently actionable, keep a separate finding. Line proximity and lexical overlap never decide this automatically.

Reposting a point a human already made — especially the PR's own reviewer — reads as "the bot didn't read the thread" and tanks trust in the whole batch (real incident on project B: argus duplicated the user's own earlier comment → "pk tu répètes, ta pas lu ou quoi ?"). Building on an existing thread with credit (a project B review, gemini overlap acknowledged in the finding) is the correct pattern.

3. **A precisely refuted finding is never re-posted.** On a re-run, read the human replies on prior threads and verify them against the exact scenario and expected behavior. A disagreement with the suggested fix or a statement that the change is intentional does not withdraw a demonstrated harmful consequence. New evidence that answers a refutation belongs in the existing thread, not a new one (real incidents on project A: a second round ignored 3 rejections from the first, posted under an hour earlier; the TODO/FIXME rule refuted on one PR was re-posted on another less than twenty minutes later).
4. **Commenting on another reviewer's claim is itself an assertion.** Endorsing, ranking ("higher-priority"), or refuting a human's or bot's finding in the review body requires the same evidence bar as an own finding — open the schema, check the docs first. Real incident on project A: the body promoted gemini's `owner.account` null-safety claim to "higher-priority" while the Prisma relation is `required`; the author had to refute argus's endorsement. Refuting with a doc citation is high-value (e.g. TanStack Table default columns); an unverified endorsement is a co-signed FP — when unverified, say nothing about it.

## Post

```bash
gh api "repos/$OWNER_REPO/pulls/$PR/reviews" --method POST --input "$ARGUS_TMP/review.json" \
  --jq '{id, state, html_url, inline: (.comments|length)}'
```

Confirm `inline` > 0 (unless the only findings were genuinely off-diff). If it is 0 while findings exist, the lines did not anchor — re-check line-validation before falling back to the body.

**Count-consistency check (mandatory):** the counts table in the review `body` must equal *posted inline comments + file-level anchors + off-diff bullets actually listed in the body*, after semantic dedupe and anchoring. One consolidated cause may require several independently resolvable comments; the public table counts those posted items, while the local report can also state the unique-cause count. Every finding the table advertises must exist as a trackable item — a table announcing 11 findings with 3 posted and 8 living only in body prose is a posting bug (real incident on project B). A summary that announces "1 warning + 3 nits" while only 1 inline comment exists is a posting bug (real incident on project A) — rebuild the body table from the final `comments[]` + file-level anchors + off-diff list, then recompute the posted verdict and event.

## Failure handling

- **422 "line must be part of the diff"** on the whole request — one or more `comments[]` lines are off-diff. Identify the offending comment(s), move **only those** into the summary `body` bullet list, keep the rest inline, and re-post. Never drop a finding silently; never collapse all findings into the body because one failed.
- **403 / not a collaborator** — surface to the user; they may need to post under their own auth.
- **Wrong PR / branch mismatch** — re-resolve `PR` and `HEAD_SHA`; never post to a PR the user did not confirm.

## After posting

Report back: PR#, number of **inline** comments posted (broken down by severity, nits included), number folded into the summary body (with why), the verdict, and the **review state submitted** (`REQUEST_CHANGES`, `COMMENT`, or `APPROVE` — confirm against the `state` field returned by the `gh api … /reviews` call). Keep the local rendered report intact — posting is additive, not a replacement for the report.
