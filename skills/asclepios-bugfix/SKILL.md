---
name: asclepios-bugfix
description: "When the user describes a bug and wants it fixed and shipped as a PR in one go — 'fixe ce bug et fais une PR', 'corrige et push', 'asclepios: …'. Pipeline: worktree → validated root cause → fix → draft PR."
---

# Asclepios — Bugfix → PR

Full pipeline from bug description to draft PR: worktree → root cause analysis → adversarial validation → fix → quality gates → push → PR. The worktree is removed after the PR is created; the branch lives on GitHub.

## Process

### 1. Preconditions

- Verify the cwd is a git repo and `gh auth status` succeeds. Abort with a clear message otherwise.
- Identify the default branch (`gh repo view --json defaultBranchRef -q .defaultBranchRef.name`) — the PR base.
- Run `git fetch origin <default-branch>`. If the working tree is dirty or the local branch has unpushed commits, warn the user: the worktree starts from `origin/<default-branch>`, so uncommitted and unpushed local changes are NOT included.

### 2. Create the worktree

Use `EnterWorktree` (load via ToolSearch if deferred) with a kebab-case name prefixed `fix/`, derived from the bug description (e.g., `fix/csv-export-crash`); in a tool without it, run `git worktree add -b fix/<name> <path> origin/<default-branch>`. In the worktree you just created, before any edit, check that `git log --oneline origin/<default-branch>..HEAD` prints nothing; if it prints commits, recreate the branch from `origin/<default-branch>` (`git switch -C fix/<name> origin/<default-branch>`). Do not re-enter if already inside a worktree — investigate and fix in place instead, never recreate its branch, but still follow steps 3–7.

### 3. Investigate — root cause analysis

Reproduce or locate the defect before any fix. Use `systematic-debugging` when it is installed. Produce a written diagnosis:

- **Symptom**: observable behavior from the bug description
- **Root cause**: the precise mechanism (file:line, the faulty assumption or state)
- **Evidence**: what was read/run that supports this (code paths, repro, logs)
- **Proposed fix**: minimal change addressing the cause, not the symptom

If the bug cannot be reproduced or located with confidence, stop and report findings to the user instead of guessing.

### 4. Adversarial validation by subagent

Launch a read-only subagent in a fresh context with the full diagnosis and this mandate:

> Try to REFUTE this diagnosis. Read the cited code paths. Check: (1) does the claimed mechanism actually produce the reported symptom? (2) is there an alternative cause that fits the evidence better? (3) would the proposed fix introduce regressions or only mask the symptom? Return verdict CONFIRMED or REFUTED with reasoning.

- **CONFIRMED** → proceed to step 5.
- **REFUTED** → re-investigate incorporating the objections, update the diagnosis, re-validate. At most two iterations total; if still no agreement, stop and present both hypotheses to the user.

### 5. Fix

- Apply the minimal fix per `coding-convention`. No band-aid fixes, no unrelated cleanups.
- Run the `simplifier` skill on modified files.
- Run a regression check (`regression-check` skill) on the changed symbols.
- Run typecheck + lint from `package.json` scripts on modified files, then the tests related to the modified files (not the full suite); fix failures with minimal diff.
- Do not add tests unless the user asked.
- Show the symptom before the fix and its absence after. If you could not reproduce it, say so in the PR.

### 6. Commit & push

- Commit with a conventional message (`fix: <symptom> — <one-line cause>`). NEVER use `--no-verify`; if pre-commit hooks are slow, raise the Bash timeout (some repos need up to 600s).
- **Pre-push review**: run the `argus-review` skill in light mode (its default) on the branch. Fix `critical` and `warning` findings (amend or follow-up commit), ignore nits, then rerun the checks of step 5 once. Do NOT use `--post` — the PR doesn't exist yet.
- `git push -u origin <branch>`.

### 7. Draft PR + cleanup

Create the PR as **draft**:

```bash
gh pr create --draft --base <default-branch> --title "fix: <symptom>" --body "<body>"
```

PR body structure: `## Bug` (original description), `## Root cause` (validated diagnosis), `## Fix` (what changed and why it's not a band-aid), `## Validation` (gates run, subagent verdict, the symptom before the fix and its absence after, or a statement that it could not be reproduced).

Then clean up: leave the worktree with `ExitWorktree` (without discarding the branch — it's pushed), then `git worktree remove <path>` and `git worktree prune`. Report the PR URL to the user.

## Gotchas

- The validation subagent must run in the worktree path — pass the absolute worktree path in its prompt, otherwise it reads the main checkout (possibly a different state)
- `gh pr create` fails if the branch has no upstream.
- Check whether the user's repro depends on uncommitted local changes before concluding "cannot reproduce".
- Keep the worktree if any step after push fails, so the user can iterate.
- **NEVER `git stash` inside a worktree** — the stash stack is shared with the main checkout; a `pop` applies AND drops one of the user's stash entries. To compare against a clean state, `cp` the modified file aside and `git checkout -- <file>` instead. (If a stash entry was accidentally dropped: find the orphan commit via `LC_ALL=C git fsck --unreachable --no-reflogs`, restore with `git stash store -m "<original msg>" <sha>`.)
- A fresh worktree may need dependency install AND code generation before typecheck — a stale or missing generated client produces phantom type errors in unrelated files; verify env before concluding "pre-existing errors"
- A worktree nested inside the repo (e.g. under `.claude/worktrees/`) makes tools that walk UP for their config load the MAIN checkout's file — lint or pre-commit can fail on rules the worktree's own config does not have. Fix: `git worktree move <path> /tmp/<name>` outside the repo, commit there, then `git worktree remove`. Never bypass by hiding the config or using --no-verify
- Check `git log origin/<base>..HEAD` before pushing; if an unrelated parent commit is included, `git rebase --onto origin/<base> <unrelated-sha> <branch>`.
