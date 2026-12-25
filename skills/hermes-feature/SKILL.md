---
name: hermes-feature
description: "When the user asks for one feature outside a milestone that needs design before code (it touches several files, or creates a type, module or route) — 'implémente cette feature', 'ajoute…', 'add this feature', 'hermes'. Pipeline: smallest change that meets the goal → fresh worktree → design before code → minimal implementation → fixed finish order. Not for a small change (make it directly), a bug (asclepios-bugfix), a list of features (jalon) or an analysis only (athena-analysis)."
---

# hermes-feature — one change, designed before it is coded

> Hermes, the messenger, carried one message at a time by the shortest road. This skill takes one requested change to a checked result without detours.

## When NOT to use

- A small change (a few lines, no new type, module or route) → make it directly: the smallest change that meets the goal, then the usual checks. This workflow would cost more than the change.
- A bug → `asclepios-bugfix`.
- A list of features (a milestone) → `jalon` (optional companion skill, not in skillzer).
- An analysis or a recommendation only, no code → `athena-analysis`.

## Process

1. **Goal.** Restate the goal and the smallest change that meets it. The rest of the work stays inside that change. When a pull request is expected and the user has not said who merges it, ask once here whether you may merge it when every check passes, then keep working without waiting for the answer. No answer means no.
2. **Fresh worktree.**
   - **Base:** `origin/<default-branch>`, unless the user names another branch (for example `dev`). Run `git fetch origin`.
   - **Already inside a worktree:** work there, do not create another and never recreate its branch. This run did not create it, so step 8 keeps it. Skip to the setup line below.
   - **Create** the worktree on a new branch from that base, then enter it: `git worktree add -b feat/<name> ../<repo>-worktrees/<name> origin/<base>`, outside the repo so tools that walk up for their config (lint, pre-commit) do not load the main checkout's file, then `EnterWorktree` with `path` (load via ToolSearch if deferred; its `name` mode cannot take a base branch, so do not use it). If `feat/<name>` already exists, pick another name. Note that this run created the worktree and the branch (step 8 needs it).
   - **Check** before any edit that `git rev-parse HEAD` equals `git rev-parse origin/<base>`; otherwise leave it (`ExitWorktree` with `action: "keep"`), run `git worktree remove <path>` and `git branch -D feat/<name>` (both created by this run), and create it again.
   - **Setup:** make it runnable with the project's own setup (its `setup-worktree.sh` or documented steps), never with `daedalus-setup-worktree`. When the project has none, say so in the report and go on with what runs. Whenever you start an app, start it in the background and note its PID and URL (step 7 needs them).
3. **Design before code.** Trace what the change touches. Search every package for code to reuse. Prefer the option that deletes or extends existing code, and remove dead code before building on it. Name the data shape and the public contract. Only when a new type, module or route is needed: sketch two shapes in a few lines and keep the one that adds the least code, where each piece of state has one owner, each task has one way to do it, and callers need to know least. A second boolean that must stay in sync with the first, or one more branch on an if/else chain: model it as one type (union, state machine, lookup table) when that deletes branches. Keep boring code when the shape is clear and local.
4. **Implement** that shape and nothing the request does not ask for: no option, no abstraction, no wrapper with a single caller, no case kept "for later". Fewer lines beat elegant boilerplate. Validate at the system boundary (user input, network, storage) and trust internal types; add any other guard only when you can show the failure path it closes. Do not add tests unless the user asked; report any critical failure path left without a test and propose the smallest test for it.
5. **Finish in this order:** the `simplifier` and `regression-check` skills (invoke them, do not imitate them), typecheck, lint and the existing tests related to the modified files, then `argus-review` (after step 6 when a screen changed, so it also reviews the fixes the visual check leads to). Argus reads committed branch changes or staged ones, never unstaged edits: when the work is committed, run it on the branch; otherwise stage it with `git add` (staging is not committing) and run `argus-review --staged`. Edit only after argus's final verdict (arbiter included), then fix `critical` and `warning` findings backed by evidence and rerun once each check those fixes invalidate. Send the output of every check to its own private log file outside the repo (standard output and errors; never publish it raw), keep its exit code, and search the log instead of running the check again (never pipe a check through `tail`, `head` or `grep`, never a short `timeout`). A passing result, including one from `simplifier` or `regression-check`, is reused only for the same command and scope, while everything it depends on is unchanged: the code checked, the packages it imports, directly or not, the consumers it examined, dependencies, generated files, configuration and base commit. In doubt, run it again. Run the full test suite, or any check that takes more than about 5 minutes, once, after the last edit, and never while step 6 drives the browser. A large diff is not a reason to skip a step: it is where review matters most.
6. **A screen, the runtime or the toolchain changed:** start the app and check the changed screen or its main path (the repo's `verify-<app>` skill when it has one). With `playwright-cli`, use a session named after the branch (`playwright-cli -s=<branch>`): parallel workers share the default session. If the change alters how a feature of that skill's map is reached or driven, update its `verify-<app>` file in the same pull request.
7. **Report.** First, also when the run stops before this step, stop the dev servers it started with their child processes, check that their URL no longer answers, and close its own browser session (`playwright-cli -s=<branch> close`). Stop only the recorded process, after checking that its PID still runs the command you started, and its verified descendants. A matching working directory does not prove ownership: other agents can share the worktree. Leave an uncertain process running and report it. Never stop by process name or port alone, nor with `close-all` or `kill-all`: other agents share the machine. When the user wants to try the app, leave it running and give its URL. Then report in at most 6 lines: the outcome, the checks actually run and every skipped step with its reason. The design choice, the worktree path and branch, the diff size (`git diff --shortstat origin/<base>`) and the full check list go in the pull request body when one exists. Do not commit or push unless the user asked. Open a pull request only when asked, with `gh pr create` when the host's pull request tool fails on GitHub authentication. Never merge without permission.
8. **After a merge** (yours with permission, or one the user reports), close the branch with [`references/closing.md`](references/closing.md).

## Heavy checks

When the `heavy-check` skill is installed, run every typecheck, whole-package lint, test suite and build through its script, including those `simplifier` and `regression-check` start. Give parallel workers the script path.

## Delegation

When you delegate part of the work, give the worker the file paths, the named data shape and the success criteria, and paste the rules that apply into the prompt: the worker does not see this skill. The scope of the brief is the ceiling, not the floor. Ask for the pull request URL and a report of at most 6 lines; the rest goes in the pull request body. Give parallel workers disjoint files: renames and edits of shared files stay with you. Argus and the final report stay with you: if the worker could not run argus-review, run it yourself on the branch before reporting. When a screen changed, replay its main path in the browser yourself before calling the pull request verified.

## Gotchas

- **Never `git stash` inside a worktree**: the stash stack is shared with the main checkout, so a `pop` applies and drops one of the user's entries. To compare against a clean state, copy the file aside and `git checkout -- <file>`.
