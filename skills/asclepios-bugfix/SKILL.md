---
name: asclepios-bugfix
description: "When the user describes a bug and wants it fixed and shipped as a PR in one go — 'fixe ce bug et fais une PR', 'corrige et push', 'asclepios: …'. Pipeline: worktree → validated root cause → fix → draft PR."
---

# Asclepios — Bugfix → PR

Full pipeline from bug description to draft PR: worktree → root cause analysis → adversarial validation → fix → quality gates → push → PR. The worktree this run created is removed after the PR is created; the branch lives on GitHub.

## Process

### 1. Preconditions

- Verify the cwd is a git repo and `gh auth status` succeeds. Abort with a clear message otherwise.
- Identify the default branch (`gh repo view --json defaultBranchRef -q .defaultBranchRef.name`) — the PR base.
- Run `git fetch origin <default-branch>`. If the working tree is dirty or the local branch has unpushed commits, warn the user: the worktree starts from `origin/<default-branch>`, so uncommitted and unpushed local changes are NOT included.

### 2. Create the worktree

Use `EnterWorktree` (load via ToolSearch if deferred) with a kebab-case name prefixed `fix/`, derived from the bug description (e.g., `fix/csv-export-crash`); in a tool without it, run `git worktree add -b fix/<name> <path> origin/<default-branch>`. In the worktree you just created, before any edit, check that `git log --oneline origin/<default-branch>..HEAD` prints nothing; if it prints commits, recreate the branch from `origin/<default-branch>` (`git switch -C fix/<name> origin/<default-branch>`). Note in your working notes that this run created the worktree and the branch. Do not re-enter if already inside a worktree — investigate and fix in place instead, never recreate its branch, but still follow steps 3–7; that worktree was not created by this run, so step 7 keeps it.

### 3. Investigate — root cause analysis

Reproduce or locate the defect before any fix: first try to prove the reported bug with `argus-review/references/reproduction.md`, briefing the test writer with the user's description, not with a suspected cause. Use `systematic-debugging` when it is installed. Produce a written diagnosis:

- **Symptom**: observable behavior from the bug description
- **Root cause**: the precise mechanism (file:line, the faulty assumption or state)
- **Evidence**: what was read/run that supports this (code paths, repro, logs)
- **Proposed fix**: minimal change addressing the cause, not the symptom

If the bug cannot be reproduced or located with confidence (first check whether the user's repro depends on uncommitted local changes), stop and report findings to the user instead of guessing.

When you start an app or a browser session to reproduce the bug, note its PID and URL. Stop both with their child processes after the checks of step 5, before step 7 removes the worktree, or as soon as the run stops earlier. Stop only the recorded process, after checking that its PID still runs the command you started, and its verified descendants. A matching working directory does not prove ownership: other agents can share the worktree. Leave an uncertain process running and report it. Never stop by process name or port alone.

### 4. Adversarial validation by subagent

Launch a read-only subagent in a fresh context with the full diagnosis, the absolute worktree path (otherwise it reads the main checkout) and this mandate:

> Try to REFUTE this diagnosis. Read the cited code paths. Check: (1) does the claimed mechanism actually produce the reported symptom? (2) is there an alternative cause that fits the evidence better? (3) would the proposed fix introduce regressions or only mask the symptom? Return verdict CONFIRMED or REFUTED with reasoning.

- **CONFIRMED** → proceed to step 5.
- **REFUTED** → re-investigate incorporating the objections, update the diagnosis, re-validate. At most two iterations total; if still no agreement, stop and present both hypotheses to the user.

### 5. Fix

- Apply the minimal fix per `coding-convention`. No band-aid fixes, no unrelated cleanups.
- Run the `simplifier` skill on modified files.
- Run a regression check (`regression-check` skill) on the changed symbols.
- In a fresh worktree, install dependencies and run code generation first (a stale generated client produces phantom type errors). Run typecheck + lint from `package.json` scripts on modified files, then the tests related to the modified files (not the full suite); fix failures with minimal diff. Send each check's output to its own private log file outside the repo (standard output and errors; never publish it raw), keep its exit code, and search the log instead of piping the check through `tail`, `head` or `grep` and running it again. A passing result, including one from `simplifier` or `regression-check`, is reused only for the same command and scope, while everything it depends on is unchanged: the code checked, the packages it imports, directly or not, the consumers it examined, dependencies, generated files, configuration and base commit. In doubt, run it again.
- Do not add tests unless the user asked; report any critical failure path left without a test and propose the smallest test for it.
- Show the symptom before the fix and its absence after, with the same test or browser steps. Move the temporary test out of the repository before the commit. If you could not reproduce it, say so in the PR.
- When the `heavy-check` skill is installed, run every typecheck, whole-package lint, test suite and build through its script, including those `simplifier` and `regression-check` start.

### 6. Commit & push

- Commit with a conventional message (`fix: <symptom> — <one-line cause>`). NEVER use `--no-verify`; if pre-commit hooks are slow, raise the Bash timeout (some repos need up to 600s).
- **Pre-push review**: run the `argus-review` skill in light mode (its default) on the branch. Note `git rev-parse HEAD` before the review and before each later read: the reader's patch is `git diff <that sha>..HEAD`. Prove the defects that can be run with `argus-review/references/reproduction.md`, then fix the `critical` and `warning` findings that are « prouvé » or confirmed in the code (amend or follow-up commit), list the nits and fix one only when the reported bug is not fully fixed or the user would see the defect, and rerun once each check of step 5 those fixes invalidate. If anything was fixed, one fresh reviewer reads the fixes, briefed with `argus-review/references/fix-review.md`: this is read 2. If it finds a defect, prove it, fix everything in one batch, rerun the checks this batch invalidates and have read 3 cover those fixes only when they change behavior. There is no read 4: put what remains in the PR body and tell the user. Do NOT use `--post` — the PR doesn't exist yet.
- `git push -u origin <branch>`.

### 7. Draft PR + cleanup

Create the PR as **draft**:

```bash
gh pr create --draft --base <default-branch> --title "fix: <symptom>" --body "<body>"
```

PR body structure: `## Bug` (original description), `## Root cause` (validated diagnosis), `## Fix` (what changed and why it's not a band-aid), `## Validation` (gates run, subagent verdict, the proof label of each defect, the symptom before the fix and its absence after, or a statement that it could not be reproduced).

Then clean up, only if step 2 created the worktree. When the worktree holds a `.wt-project` file, removing it leaves its Docker containers and volumes running with no owner: first give the user the project name (line 1 of that file) and `./teardown-worktree.sh`, which deletes that data, and keep the worktree until they answer. Otherwise leave it with `ExitWorktree` and `action: "keep"` (the branch is pushed), then `git worktree remove <path>` (never `--force`) and `git worktree prune`. A worktree the run did not create stays. If any step after the push fails, keep the worktree so the user can iterate. Report the PR URL to the user.

Once the PR is merged, close the branch with [`references/closing.md`](references/closing.md).

## Gotchas

- **NEVER `git stash` inside a worktree** — the stash stack is shared with the main checkout; a `pop` applies AND drops one of the user's stash entries. To compare against a clean state, `cp` the modified file aside and `git checkout -- <file>` instead.
- A worktree nested inside the repo (e.g. under `.claude/worktrees/`) makes tools that walk UP for their config load the MAIN checkout's file — lint or pre-commit can fail on rules the worktree's own config does not have. Fix: `git worktree move <path> /tmp/<name>` outside the repo, commit there, then `git worktree remove`. Never bypass by hiding the config or using --no-verify
- Check `git log origin/<base>..HEAD` before pushing; if an unrelated parent commit is included, `git rebase --onto origin/<base> <unrelated-sha> <branch>`.
