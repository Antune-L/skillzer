---
name: argus-review
description: 'When asked to review a PR or branch ("review this PR", "PR review", "argus", before merging), fan the diff out to parallel read-only reviewers and return a severity-ranked verdict; optionally post inline via gh.'
---

# Argus — autonomous PR review

> Argus Panoptes, the hundred-eyed watchman. This skill fans the diff out to several independent reviewers at once, then judges what they saw.

**Self-contained by design.** Argus assumes nothing else is installed: it dispatches default `general-purpose` subagents; each reviewer gets its methodology by **reading files** inside `argus-review/references/` and the run's scratch dir (absolute paths carried in the prompt — never pasted content). A path costs one line as parent output; the reviewer reads it as cheap input tokens.

**Coordinator + read-only.** Argus never edits code and never reviews code itself in the parent. It dispatches, validates structured replies, aggregates a verdict, and (only when asked) posts findings to a PR.

## When to use / not use

Use: "review this PR / branch", "review against `<base>`", "argus", self-review before opening or merging a PR, after a refactor.
Not: quick pass on uncommitted scratch work (review inline), debugging a failure, applying fixes (argus is read-only), repo-wide audits (every reviewer is diff-scoped).

## Invocation & scope

| Invocation                     | Meaning                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| `argus`                        | Current branch vs base — **light** (quality, conventions, regression, logic) |
| `argus --full` (or "complet")  | Current branch vs base — **full** (light + architecture, security and broader verification)                    |
| `argus <base>`                 | Current branch vs an explicit base (e.g. a stacked feature branch)                        |
| `argus <branch> --base <base>` | A colleague's branch — `git fetch origin <branch>` first                                  |
| `argus --staged`               | Staged changes only (`git diff --cached`)                                                 |
| `argus --content`              | Diff of data or content files only (question banks, translations, fixtures) — **content**; a depth, combine it with a base, branch or `--staged` |
| `argus --post[=<PR#>]`         | After reviewing, post findings inline on the PR via `gh` ([`references/posting.md`](references/posting.md)). Combine with any scope. |

**French prose aliases** (map, don't ask): "commente/poste sur la PR" → `--post`; "complet"/"full" → `--full`; "mode light" → light; "PR <N>" **combined with a posting phrase** → `--post=<N>` (a bare "review la PR <N>" is a read-only review — never auto-post without posting intent). When `--post` has no number, auto-resolve it from the branch (`gh pr view <branch> --json number -q .number`) and announce it; ask only when no open PR exists or resolution is ambiguous.

**Depth default is light.** Use full for large refactors, new modules, payment/auth/security-sensitive changes, or on request.

**Base resolution (in order):** explicit arg → `git symbolic-ref refs/remotes/origin/HEAD` (strip `origin/`) → `main` → `master` → `dev`. If none exists, ask. Stacked bases are common — when the user names a base, trust it over the default.

## Reviewer set per depth

| Depth           | Reviewers dispatched                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------ |
| light (default) | quality · conventions · regression · logic                                                       |
| full (`--full`) | quality · architecture · regression · security · conventions · logic |
| content (`--content`) | logic (user-facing content, item 11) · regression (consumers of the data shape) |

**Use the specification workflow at any depth** when an applicable concrete specification is available. The [specification workflow](references/spec-review.md) assigns the existing logic reviewer to **Behavior**, adds an independent **Specification compliance** reviewer, and sends all grouped findings to one arbiter. The other dimensions keep their scopes.

**With no usable specification**, logic checks domain invariants and available intent context. Use the ordinary [adversarial verifier](references/verifier.md): surviving criticals in light, surviving warnings and criticals in full and content. Dispatch verifiers as replies arrive. Report the specification coverage limit.

Gaps the classic 5-dimension split misses are **folded into existing reviewers**, each **capability-gated** — it only runs when the project has that capability (detected in step 3):

| Folded check                                                          | Owner        | Runs only if                                             |
| --------------------------------------------------------------------- | ------------ | -------------------------------------------------------- |
| i18n / hardcoded user-facing text / locale-unaware formatting         | conventions  | `i18n` detected (i18n lib or `messages/`·`locales/` dir) |
| Accessibility (alt, aria, headings)                                   | quality      | `frontend` detected (JSX/markup in changed files)        |
| React anti-patterns (`useEffect` misuse, stale closures)              | quality      | `react` detected                                         |
| Payment/financial security (order-state, webhook idempotency)         | security     | `payments` detected                                      |
| Cross-package boundary checks                                         | architecture | `monorepo` detected                                      |
| Error-handling & edge-cases, performance                              | quality      | always                                                   |
| Transaction boundaries, background-job claim/lease, external-call amplification | quality | always                                              |
| Reuse against the existing tree (new-symbol seed, step 4)             | quality      | always                                                   |
| Removed-behavior blast radius (removed-line seed, step 4)             | regression   | always                                                   |
| Toolchain/build-config blast radius & version pinning                 | regression   | always                                                   |
| Access-loss dual check (who *loses* access, uniformity across guards) | security     | always                                                   |
| Recurrence guard + pre-existing-data/backfill on fix & migration PRs  | logic        | always                                                   |
| Zero-value wrappers/aliases around a primitive                        | quality      | always                                                   |
| File-size and inline-type signals of concrete maintenance or contract issues | quality | always (size), typed code (inline type) |
| Library API best-practices (Zod, TanStack Query, Drizzle, …)          | quality      | lib detected in the stack manifest (step 3)              |
| ORM migration hygiene (hand-written migrations, snapshot drift)       | quality      | `drizzle` or `prisma` in the stack manifest              |

Per-reviewer methodology: [`references/dimensions.md`](references/dimensions.md). Capability detection: [`references/mechanical-checks.md`](references/mechanical-checks.md). Per-library checklists: [`references/library-practices.md`](references/library-practices.md).

## Procedure

1. **Resolve scope** — depth, base, branch/staged, `--post`. Verify the branch exists; `git fetch origin <branch>` for remote branches.
2. **Create the scratch dir, pre-compute the diff once to a file** — reviewers read the file; the parent never holds the patch (only the `--stat`):
   - `ARGUS_TMP=$(mktemp -d "${TMPDIR:-/tmp}/argus.XXXXXX")` — unique per run; echo the path and **carry it literally into every later command** (env doesn't persist across Bash calls).
   - Reviewed revision: `git rev-parse <branch>`, or `git write-tree` for `--staged`. Carry the id into every envelope.
   - File list: `git diff --stat <base>...<branch>` (or `--cached --stat`).
   - Full patch: `git diff <base>...<branch> > "$ARGUS_TMP/diff.patch"` — redirect straight to the file, never echo the patch.
   - **Strip ignored paths** (generated/lock/snapshot — exclude pathspecs per mechanical-checks.md ignore list). State what was dropped.
   - Patch > ~60k chars (`wc -c`) → regenerate it with `-U1` and flag the reduced context to reviewers.
   - **Snapshot branch-side files when the reviewed branch is NOT the current HEAD** (remote branch, stacked base, agent slot on another ref): `git diff --name-only <base>...<branch> | while IFS= read -r f; do mkdir -p "$ARGUS_TMP/branch/$(dirname "$f")" && git show "<branch>:$f" > "$ARGUS_TMP/branch/$f" 2>/dev/null || true; done` (deleted files just skip). Reviewers/verifiers `Read` these for context on changed files instead of running `git show <branch>:<path>` themselves. Branch checked out → skip and pass `Branch snapshots: none — working tree is on the reviewed branch` in every envelope.
3. **Detect capabilities + stack manifest** (mechanical-checks.md §Capability detection): `i18n`, `frontend`/`a11y`, `react`, `monorepo`, `payments`, plus `libs=…` from `package.json`. **Check the per-repo cache first** (mechanical-checks.md §Cache — keyed on the package manifests, stored in the common git dir): a hit replaces the whole detection with one command. Compute once; pass the flags into every dispatch. The quality reviewer reads library-practices.md itself. **A reviewer must skip a sub-check whose capability is off** — that flag would be a false positive, not a finding.
   **Gather intent once and choose the workflow** per [spec-review.md §Usable specification](references/spec-review.md#usable-specification). Sources include the user-provided brief, PR title+body (`gh pr view --json title,body`), linked PRD/Notion card, and `git log <base>..<branch> --format='%s%n%b'`. Retain exact source text. Pass intent only to roles allowed to see it.
   **Record the project checks' status once**, since no reviewer runs them: the results the caller gives with their commit, or `gh pr checks <PR>` when `gh pr view <PR> --json headRefOid -q .headRefOid` equals the reviewed commit before and after the call. Another commit, pending, or nothing available → `not verified`. A `--staged` review accepts only results the caller obtained on the same staged content. Never run them to fill the gap.
   **Resolve visual intent into text in the parent — never hand a raw image/Figma URL to a subagent** (text-only agents can't see it):
   - **Figma links** in the PR body → Figma MCP (`get_screenshot` + `get_design_context`/`get_metadata`), distill a **compact textual spec**: fields, labels, actions, visible states, explicit values/rules. MCP unavailable → record `"figma <url> — not rendered"`.
   - **Screenshots** → fetch (`gh api <url> > $ARGUS_TMP/shot-N.png`, then `Read`), distill the same spec. Unfetchable → `"screenshot <url> — not rendered"`.
   - Pass the specs as the **Mockup / screenshot spec** intent source. Include `— not rendered` gaps in the intent supplied to the appropriate reviewer.
4. **Run the mechanical pre-pass** (mechanical-checks.md) — cheap grep over the diff for mechanically-detectable bans → seed list of candidate hits with `file:line`, passed to the **conventions** reviewer as "pre-found candidates — verify each against the rule source, then extend." Also `wc -l` + `--numstat` the changed files → **file-size seed** (files ≥~400 lines total, with diff-added counts) passed to the **quality** reviewer (mechanical-checks.md §File-size count). Also extract added top-level symbols and grep the tree for existing equivalents → **new-symbol seed** to **quality** (§New-symbol seed — reuse is the top measured recall gap), and grep the patch's load-bearing removed lines (dropped props/guards/transactions/fallbacks) → **removed-behavior seed** to **regression** (§Removed-line seed).
5. **Dispatch all reviewers in parallel.** Use default `general-purpose` agents and the envelope from dimensions.md. With a specification, use separate fresh contexts and include only the inputs allowed for each role (spec-review.md §Independent reviews). Use absolute paths to methodology and scratch files.
6. **Validate replies as they arrive** against [contract.md](references/contract.md), including exact severity counts. On the ordinary path, apply the severity guard and dispatch the eligible findings immediately per verifier.md. On the specification path, collect every severity for arbitration.
7. **Wait for the reviewers and any ordinary verifiers.** For the ordinary path, apply verifier decisions and expose unresolved evidence in `notes[]`.
8. **Split and consolidate** per §Dedupe rules. Keep each source finding and its reviewer provenance. With a specification, send the grouped candidates and criterion coverage to the independent arbiter (spec-review.md §Arbitration). Wait for and validate the arbiter’s decision before computing a final verdict. If arbitration still fails after the retry defined there, retain the provisional results locally and withhold publication.
9. **Apply the severity guard to survivors, then recount** unique causes and any required separate comments. Compute verdict, confidence, and review completeness before rendering.
10. **Render** per [`references/report-format.md`](references/report-format.md), recording the reviewed HEAD sha.
11. **If `--post`** — follow [posting.md §Review event](references/posting.md#review-event), including the arbitration prerequisite. If the branch tip has moved past the reviewed sha, name the unreviewed commits and offer a targeted re-run instead of posting against a stale tree. Then **dedupe against existing PR threads, all authors** (humans + prior argus runs) per posting.md §Dedupe. After dedupe and anchoring, recount the posted items and recompute the posted verdict. Then post **one PR review with each finding anchored inline at `file:line`**, all severities included, and the short English body of posting.md §Review body — exhaustive contents (verdict + counts + mandatory coverage line). Never post the report as a single comment blob. Announce the resolved PR#.
12. **Cleanup** — `rm -rf "$ARGUS_TMP"`, always, even on a failed/aborted review.

The parent never re-reads files or re-reviews code. Trust the structured replies.

## For the workflows that fix the findings

`hermes-feature` and `jalon` own the fixes and what follows. Three files here serve them, and a plain `argus` run opens none: [`references/reproduction.md`](references/reproduction.md) (prove a defect before fixing it) and [`references/fix-review.md`](references/fix-review.md) (re-read the fixes, three reads at most), [`references/browser-tests.md`](references/browser-tests.md) (brief of an agent that tests a screen).

## Verdict rules

First match wins: `blocking` — any `critical` · `needs-attention` — no critical, ≥1 `warning` · `pass` — neither. Verdict goes in the report header.

**Severity-inflation guard** (before ordinary verifier dispatch and after either workflow resolves findings): severity follows the demonstrated consequence, independently of section, category, or reviewer consensus. A verdict-driving finding needs a plausible scenario and a cited expectation or invariant that the consequence violates. Mention actor, scope, or recoverability only when they materially affect severity; do not require a fixed impact checklist. A nit needs a concrete consequence, including a demonstrable maintenance burden when applicable. Drop pure style and personal preferences. Useful suggestions backed by a concrete benefit cap at `nit`. Move confirmation requests, unsupported intent questions, speculative edge cases without plausible input, and mockup omissions without a binding requirement to `notes[]` or the report's `Open questions:` line, outside findings and counts. A demonstrated issue remains a `nit` only when it meets its dimension's low-impact threshold; a functional defect does not need a written style rule to remain a finding.

Remove a finding only when evidence refutes its precise premise or scenario, or proves that the changed behavior has no harmful unhandled consequence. An author's reply is evidence to verify, not a disposition; an intentional change and an accepted tradeoff can still leave a demonstrable defect. Disagreement with the recommendation alone never withdraws the underlying defect. Drop a purported defect when evidence establishes that it is pre-existing and untouched, unrelated to the PR, or not a defect; retain a useful suggestion only at the evidence bar above. **A question never occupies a finding slot**; keep a useful unresolved question outside findings and the verdict. Additionally, cap at `warning` any `critical` whose demonstrated effect is only that code never executes or a shipped claim is vacuous. `critical` requires concrete damage such as wrong output, a crash, data loss, or a security impact. Recount after every removal, uncertainty move, severity change, split, and consolidation; derive the verdict from that final set only.

## Completeness and confidence

A review is incomplete if any reviewer lacks `status: "ok"` or `coverage: "complete"`, a required source or criterion remains unchecked, required verification or arbitration fails, or a material concern lacks evidence needed to resolve it. A zero-finding verdict can be `pass` while the review is incomplete. Label the gap explicitly and disable approval.

Confidence counts incomplete reviewers once per role, any criterion coverage gap not already counted against a reviewer, and incomplete arbitration. `high` for zero, `medium` for one, `low` for two or more. Ordinary verifier failure is reported separately from reviewer confidence.

## Dedupe rules

Split any composite write-up into independently actionable defects before dedupe. Consolidate findings, including across sections, only when they describe the same root cause, the same harmful consequence, and the same corrective action. Keep separate findings when either consequence or correction can be addressed independently.

Matching titles, categories, files, or nearby lines only nominate a pair for semantic comparison; they never trigger automatic fusion. Preserve every contributing reviewer and source finding internally, without exposing that provenance in the public review. Count the consolidated defects as causes. When one cause needs several independently resolvable anchors, keep the cause consolidated internally but publish and count each required comment separately. A finding carried in the review body is never also posted inline. Never concatenate two reviewers' write-ups with a bare `---`: every posted comment carries one finding written once, and findings kept separate keep their own comments.

**Re-runs.** Prior threads are fetched before posting (posting.md §Dedupe); open the body with `N previous findings resolved · M still open · K withdrawn`. Never open a new thread within ±10 lines of one of your own still-open threads — reply in it instead.

## Failure handling

- Error reply → retry once, same prompt. Still failing → mark failure, list under "Subagent failures".
- Reviewer can't read a path → retry once with authorized content inlined (fallback only). Preserve role isolation on retries.
- Malformed/prose output → retry once with "emit the JSON object only". Still bad → coerce to `status: "error"`.
- Counts mismatch (`summary` ≠ recount) → unreliable → mark failure.
- Timeout on a huge diff → re-dispatch the failed reviewer only, narrower path scope, `coverage: partial`.
- Account for each reviewer. In empty sections, distinguish "No findings" from an incomplete review.
- Ordinary verifier failure → retry once, then keep the evidenced findings and mark verification incomplete. For arbitration failure, follow [spec-review.md](references/spec-review.md#arbitration).

## Anti-noise

Do **not** re-flag what the team has repeatedly judged non-issues: defensive type-guard / `.filter` narrowing, routine pagination edge-cases, autogenerated `components/ui/*` import order, generated files. Findings need a concrete `file:line` + evidence — no intuition-only flags.

**A repo rule is a line in the REVIEWED repo**, quoted as `path:line` (`AGENTS.md`, `CLAUDE.md`, `docs/*.md`, lint config). The operator's global `~/.claude/CLAUDE.md`, "the reviewer instructions", and session-level rules are **never** repo rules: never cite them, never enforce them, never let them raise a verdict. A soft `prefer`/`avoid` convention is a `nit` only with a demonstrated consequence. An explicit hard ban must be quoted with its applicable scope, but exceeds `nit` only when the demonstrated consequence justifies it. Functional defects remain findings without a written convention.

Down-weight to `nit`-or-skip — FP clusters from real review data:
- intentional refactor changes matching the PR's stated intent (only their *unhandled consequences* are findings);
- static placeholder / seed / temporary data; type casts in test/mock files;
- hardcoded user-facing text on a localized project (never `critical`);
- confirmation-seeking or speculative edge cases (record a useful question outside findings and the verdict);
- extract-helper / dedup suggestions on small twins (≲30 lines, 2 occurrences);
- edge-cases the library already handles natively — check the lib's docs before flagging;
- an invariant borrowed from a sibling hook/component applied where the author deliberately diverged;
- a pattern found only in pre-existing, untouched code — omit it as a project-wide follow-up outside this PR. If the current diff introduces or modifies a demonstrated defect, keep it even when unchanged siblings share the pattern; use those siblings as context, not as proof of correctness;
- a test file ≥~1000 lines — long test files are fine, skip entirely (no `nit`).

## Gotchas

- **A sandbox may deny compound assignments like `VAR=$(mktemp -d …)`.** If a scratch-dir command is denied once, fall back immediately to `mkdir -p /tmp/argus-<pr-number-or-branch>` instead of retrying mktemp variants.

Everything a reviewer needs lives in `argus-review/references/` and the run's scratch dir, reachable by path from every dispatch. No external skills, no external contract files.
