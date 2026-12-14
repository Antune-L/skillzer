---
name: minos-pr-feedback
description: 'When the user has reviewer feedback on a GitHub PR (human or bot like gemini-code-assist) — "j''ai des retours sur la PR", "résous/corrige ce qui est pertinent", "lis les commentaires de la PR, qu''en penses-tu ?" — triage the threads, and fix only the pertinent ones when asked to act. Not for publishing our own review findings — that is argus-review --post.'
---

# minos-pr-feedback — triage and fix reviewer comments on a PR

> Minos, judge of the dead, who weighs each soul and pronounces its fate. This skill weighs each reviewer comment — apply or dismiss — and acts only on those that earn it.

A reviewer (human or a bot like `gemini-code-assist`) left comments on the PR. Fetch them, **triage by relevance**, and **apply only the pertinent fixes** — drop nits. The genuinely uncovered workflow: existing review skills review *your* diff, they don't consume *others'* comments. This is the step the user otherwise does by hand on nearly every PR.

## When to use

- "j'ai des retours sur la PR N", "résous/corrige ce qui est pertinent", "les plus pertinents à corriger"
- "retours de gemini-code-assist, qu'en penses-tu ?", "lis les commentaires de la PR via gh"

## When NOT to use

- **Generating** a review of a diff → that is `argus-review` / `pr-review-orchestrator`. This skill consumes existing comments; it does not fan out reviewers.
- **Posting** our own findings to a PR → that is `argus-review --post`. This skill only posts one-line closure replies on triaged threads, never new review findings.
- Replying to a reviewer in prose without changing code → just answer; no skill needed.
- A single obvious comment the user already pasted inline → just fix it.

## Resolve the target PR

Never ask the user for the PR number when it is derivable.

```bash
OWNER_REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)
PR=$(gh pr view --json number -q .number)            # current branch → its open PR
# named branch instead of current:  gh pr view <branch> --json number -q .number
```

- An explicit number in the prompt always wins (even a fuzzy "PR <N> j'imagine" — verify it matches the branch, correct it if not).
- No PR for the branch → tell the user. Never invent a number.

## Read or act

Decide the mode from the prompt before step 1:

- **Read** (default): the prompt asks to read, look at or give an opinion ("lis les commentaires", "regarde les retours", "qu'en penses-tu ?"). Run steps 1–5 up to the triage table, then stop: no edit (`rejected-patterns.md` included), no commit, no push, no reply, no resolve.
- **Act**: the prompt asks for a change ("corrige", "résous", "applique", "fixe"), or the user approves the triage table. Run every step.
- A refusal to publish ("ne push pas", "ne poste rien") keeps the fixes local: no push, no reply, no resolve, no minimize.

## Procedure

Full `gh` commands and the triage rubric: [`references/procedure.md`](references/procedure.md). Essentials:

1. **Resolve the PR** (above).
2. **Fetch all three comment sources** — comments live in three different GitHub APIs; fetching only one misses feedback:
   - inline review comments (`/pulls/{PR}/comments`),
   - review summaries + state (`/pulls/{PR}/reviews`),
   - top-level conversation comments (`/issues/{PR}/comments`).
3. **Drop noise** — skip comments on resolved threads, `outdated`/superseded lines, and the user's own. Bots (`gemini-code-assist`, `coderabbitai`, …) post a verbose summary + many inline nits — judge each on merits, not by volume.
4. **Triage each surviving comment** into `apply` / `ask` / `skip-nit` / `skip-wrong`, each with a one-line reason (rubric in `procedure.md`). Consult [`references/rejected-patterns.md`](references/rejected-patterns.md) first — recurring comment classes carry a default verdict; append new recurring classes after the run. Default: only `apply` the genuinely pertinent; **nits are skipped** unless the user said otherwise.
5. **Present the triage table first** (comment → verdict → reason). In read mode, stop here. In act mode, **apply the `apply` set** as real code changes — grouped, smallest diff, reusing existing project patterns.
6. **Check regressions** on changed symbols (per the user's workflow) and run typecheck/lint on touched files.
7. **Commit + push the applied fixes** — stage only the files minos touched, commit with a conventional message, and push to the PR's head branch so the PR updates. Only after checks pass; skip entirely if nothing was applied or if a check failed. See [`references/procedure.md`](references/procedure.md) §6.
8. **Reply to every triaged thread, resolve the settled ones** (default) — after the push, post a one-line factual reply on each inline thread ("Fixed in <sha>." / "Skipped: nit — <reason>." / "Not applied: <reason>.") then resolve it via GraphQL. `ask` threads get an "Awaiting decision: <question>" reply but stay unresolved — an open thread with a minos reply means "your call", an open thread without one means "not triaged". Opt out with `--no-resolve` / "ne résous pas les threads" — and any explicit caller instruction forbidding replies (e.g. an orchestrator ticket saying "ne poste aucun commentaire") counts as opt-out: use the caller's closing mechanism instead. See [`references/procedure.md`](references/procedure.md) §7.
9. **Report**: what was applied (file:line), open `ask` questions, what was skipped and why (nit / out-of-scope / wrong), counts including resolved threads, and the pushed commit sha.

## Gotchas

- **Heavy commit hooks ≠ stuck commit — never `--no-verify`.** Some repos (e.g. project A's lefthook) run `pnpm i --frozen-lockfile` + full-monorepo turbo lint/format/check-types on pre-commit: several minutes, longer than the default 2-min Bash timeout. Run `git commit` with `timeout: 600000` (or `run_in_background`) and wait. Do NOT kill lefthook/turbo processes, do NOT fall back to `--no-verify` (it also skips commitlint and transcrypt). If the hook genuinely fails, report the failure instead.
