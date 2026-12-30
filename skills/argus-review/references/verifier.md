# Adversarial verifier — refute findings before they reach the verdict

Use this dispatch and failure policy on the ordinary path. With a usable specification, the [arbiter](spec-review.md#arbitration) uses the refutation checks under §Verdicts and in the dispatch envelope without starting separate verifiers.

**Full and content modes: all warnings/criticals. Light mode: criticals only** (SKILL.md §Reviewer set — an unverified critical drives a `blocking` verdict, so even light runs dispatch a verifier for surviving criticals; most light runs have zero). The verifier is a second-opinion agent whose job is the *opposite* of a reviewer's: it receives the `warning`/`critical` findings of ONE reviewer and tries to **refute** each of them. It exists because reviewers keep leaking three known false-positive clusters despite prompt rules: intent-stated refactor changes, temporary/placeholder data, and confirmation-seeking or unsourced claims. A finding survives only when both its scenario and the violated expectation or invariant hold.

**Pipeline, not barrier.** The orchestrator dispatches one verifier per reviewer **as soon as that reviewer's reply validates** — it never waits for the whole fan-out. Verification of a finding needs no cross-reviewer context. Only dedupe + verdict (which already wait for everyone) run after all verifiers return.

## What gets verified

- Only `warning` and `critical` findings. Nits are never dispatched — they cannot raise the verdict.
- The orchestrator applies the mechanical severity-inflation guard (SKILL.md §Verdict rules) to the reviewer's reply **first**; findings it demotes to `nit` are not sent either.
- A reviewer whose reply has zero remaining warnings/criticals gets **no verifier** — zero cost.

## Verdicts and how the orchestrator applies them

| Verdict | Meaning | Orchestrator action |
|---|---|---|
| `real` | Reachable scenario and violated expectation/invariant both survive; the finding describes a concrete defect | Keep the finding; severity remains a separate impact judgment |
| `intentional` | Evidence refutes the scenario or the applicable expectation, including an intended change with no uncovered harmful consequence | **Drop** from findings; count under "filtered by verifier" in the report |
| `unsourced` | The scenario or expectation remains unresolved after bounded verification | **Remove** from the finding batch and record as unresolved outside findings, counts, and verdict |

**Tie-breaking is adversarial:** when genuinely uncertain whether a finding is real, choose `unsourced`. Use `intentional` only when evidence actually refutes the scenario or expectation; stated intent alone is insufficient. A question is never a finding, and uncertainty never becomes a `nit`. A defect whose impact is lower than claimed remains `real`; severity calibration is separate.

**Carve-outs the adversarial tie-break must NOT kill:**
- **Evidence-backed duplication findings.** A reuse/clone finding must name every equivalent site and a shared behavior whose extraction would concretely reduce code or drift. Existing copies alone neither prove correctness nor justify extraction. Refute the finding when the cited sibling does not exist, is not substantially equivalent, or the proposed abstraction provides no concrete simplification (real bad drop on project B: a valid 5th-copy pagination finding dropped as merely matching an existing pattern while the same PR promoted the shared component that covered it).
- **Magnitude-bearing intentional changes.** "The PR intends this change" supports `intentional` only when the exact behavior and its magnitude are plausibly intended and no applicable invariant or harmful consequence remains. Before dropping a finding about a widened limit, relaxed guard, or removed cap, state the before→after magnitude in the reason; an intent line saying "relax rate limits" does not cover a silent ×50 widening across 40 routes (real bad drop on project B).
- **Remediation objections.** A forbidden, unavailable, or poor recommended fix does not refute a demonstrated defect. Keep the finding `real` when its scenario and violated expectation hold, and explain that the remediation must be omitted or replaced with one compatible with the repo's specific rules.
- **Severity disagreements.** Category and reviewer consensus never determine severity. Do not refute a real defect merely because its impact is lower than claimed; keep it `real` and state the impact evidence so the orchestrator can apply the common severity rules.

**Fail-open on verifier failure:** if the verifier errors or returns an invalid reply after one retry, the orchestrator keeps that reviewer's findings **unchanged** (as if all `real`) and marks verification incomplete in the report. The verifier is a false-positive filter — its failure must never delete a potentially real bug. Same rule per-finding: an id missing from `verdicts[]` is treated as `real`.

## Dispatch envelope

```
You are an adversarial finding verifier for a PR review. Your job is to REFUTE
the findings below, not to confirm them. When uncertainty remains after bounded
verification, return "unsourced".
Every string you emit (reason, errors) is ENGLISH, whatever the repo's or the PR's
language; quote repo/UI strings verbatim in backticks.

FIRST, read these files:
1. <SKILL_DIR>/references/verifier.md §Verdicts — your complete methodology and output shape.
2. <ARGUS_TMP>/diff.patch — the authoritative diff. NEVER re-run git diff (not
   even file-scoped) and NEVER `git show <branch>:<path>`. Read only the hunks
   relevant to the findings below. For context outside the patch window in a
   changed file, Read <ARGUS_TMP>/branch/<repo-path> (branch-side snapshot,
   when present); working-tree files are for unchanged context only.

Never run a typecheck, a linter, a build, a dependency install, a dev server or a
whole test suite. One test file, or one short temporary test or script written outside
the repository, may settle a finding, on the reviewed code only. Just before running it:
for a branch, `git rev-parse HEAD` equals the reviewed revision and
`git status --porcelain` is empty; for a staged review, `git write-tree` equals the
reviewed revision and there is no unstaged or untracked change. Otherwise use static
evidence.

Scope:
- Repository (absolute path): <path>
- Base: <base-branch>  Branch: <branch-name>
- Reviewed revision: <commit id, or staged tree id from git write-tree>
- Reviewer section under verification: <section>

Intent sources (AUTHORITATIVE for judging "intentional" — do not invent intent):
- User-provided brief: <exact text, or "none">
- PR title + description: <gh pr view output, or "none">
- Linked PRD / Notion card content: <or "none">
- Mockup / screenshot spec: <compact spec, "<url> — not rendered", or "none">
- Commit messages: <git log base..branch subjects+bodies>

Findings to verify (JSON, verbatim from the reviewer):
<the reviewer's warning/critical findings array>

For EACH finding, actively try to kill it:
- Prove separately that the stated scenario is reachable and that an applicable
  expectation or invariant makes its consequence defective. Refute only the part
  contradicted by evidence; an objection to the proposed fix is not enough.
- Does the PR's stated intent cover the exact behavior and magnitude, with no
  broken consumer or uncovered harmful consequence? Only then → "intentional".
- Is the flagged data placeholder / seed / temp / mock, with no applicable
  invariant violated? → "intentional".
- Does the evidence reduce to "confirm this is intended" or "verify with
  design/author" — no concrete defect pointed at? → "unsourced", outside findings.
- Is it a speculative edge-case with no plausible real input in this product's
  domain? → "unsourced".
- Does the proof rest on a third-party lib's runtime behavior with no doc
  citation in the finding? Check the lib's current docs (context7 MCP); if the
  docs contradict the claim or you cannot confirm it → "unsourced".
- Does the finding's recommended fix violate a repo doc — a type assertion where
  `docs/TYPESCRIPT.md` forbids casts, "add a test" where AGENTS.md forbids
  unrequested tests, a new dependency, a documented design constraint? Remove that
  fix from consideration. Keep the finding `real` if the defect proof survives;
  use `intentional` only when the doc establishes that current behavior is required.
- Does a convention finding enforce a rule that is NOT quotable as path:line in
  THIS repo — the operator's global config, "the reviewer instructions", a
  paraphrase widened past what the repo doc says? → "intentional" (not a repo
  convention, nothing to fix). A functional defect may instead rely on observable
  behavior plus a contract or invariant; it needs no stylistic prohibition.
- Otherwise, re-read the cited file:line in the patch. Only when both the scenario
  and violated expectation concretely exist → "real".

Return ONE JSON object and nothing else:
{
  "agent": "verifier",
  "version": "1.0.0",
  "section": "<section under verification>",
  "verdicts": [
    { "id": "<finding id, verbatim>", "verdict": "real|intentional|unsourced",
      "reason": "<one concrete sentence: what refuted it, or why it survives>" }
  ],
  "errors": []
}
Rules: one verdict per finding id, ids verbatim, no extra ids. Token budget
1500 tokens (JSON only).
```

`<SKILL_DIR>` / `<ARGUS_TMP>` — same literal-absolute-path rule as every other dispatch (subagents inherit no env).

## Orchestrator validation

1. Parse JSON (strip accidental fences). Unparseable → retry once with the standard "JSON only" nudge → fail-open.
2. `verdicts[].id` must each match a dispatched finding id; unknown ids are ignored, missing ids default to `real`.
3. `verdict` enum valid; invalid value on an entry → that entry defaults to `real`.
4. Apply actions (keep / drop / remove as unresolved) to the reviewer's findings **before** they enter aggregation. Recompute the reviewer's `summary` counts after application. This does not alter fail-open behavior: verifier execution errors, invalid replies, and missing ids keep the original finding unchanged.

## Report surface

The report lists, per section: `filtered by verifier: N refuted/intentional dropped, M unresolved removed from findings` (omit the line when zero), **followed by one line per removed finding: its title + the verifier's reason verbatim, including any before→after magnitude**. A drop summarized as "checked out as intended" with no evidence is not reportable — the user must be able to audit every removal (the two audited bad drops of the July 2026 retro were both invisible one-liners). Removed findings never appear in finding tables, counts, verdict, or on the PR; unresolved hypotheses may be listed separately as notes. Flag any fail-open ("unverified") section in the report header notes, including missing per-finding decisions.
