---
name: hermes-feature
description: "When the user asks for one feature outside a milestone that needs design before code (it touches several files, or creates a type, module or route) — 'implémente cette feature', 'ajoute…', 'add this feature', 'hermes'. Pipeline: smallest change that meets the goal → fresh base → design before code → minimal implementation → fixed finish order. Not for a small change (make it directly), a bug (asclepios-bugfix), a list of features (jalon) or an analysis only (athena-analysis)."
---

# hermes-feature — one change, designed before it is coded

> Hermes, the messenger, carried one message at a time by the shortest road. This skill takes one requested change to a checked result without detours.

## When NOT to use

- A small change (a few lines, no new type, module or route) → make it directly: the smallest change that meets the goal, then the usual checks. This workflow would cost more than the change.
- A bug → `asclepios-bugfix`.
- A list of features (a milestone) → `jalon` (optional companion skill, not in skillzer).
- An analysis or a recommendation only, no code → `athena-analysis`.

## Process

1. **Goal.** Restate the goal and the smallest change that meets it. The rest of the work stays inside that change.
2. **Fresh base.** Run `git fetch origin`, then branch from `origin/<default-branch>` (`git switch -c feat/<name> origin/<default-branch>`), never from a stale local branch.
3. **Design before code.** Trace what the change touches. Search every package for code to reuse. Prefer the option that deletes or extends existing code, and remove dead code before building on it. Name the data shape and the public contract. Only when a new type, module or route is needed: sketch two shapes in a few lines and keep the one that adds the least code, where each piece of state has one owner, each task has one way to do it, and callers need to know least. A second boolean that must stay in sync with the first, or one more branch on an if/else chain: model it as one type (union, state machine, lookup table) when that deletes branches. Keep boring code when the shape is clear and local.
4. **Implement** that shape and nothing the request does not ask for: no option, no abstraction, no wrapper with a single caller, no case kept "for later". Fewer lines beat elegant boilerplate. Validate at the system boundary (user input, network, storage) and trust internal types; add any other guard only when you can show the failure path it closes. Do not add tests unless the user asked.
5. **Finish in this order:** the `simplifier` and `regression-check` skills (invoke them, do not imitate them), typecheck, lint and the existing tests related to the modified files, then `argus-review` (after step 6 when a screen changed, so it also reviews the fixes the visual check leads to). Argus reads committed branch changes or staged ones, never unstaged edits: when the work is committed, run it on the branch; otherwise stage it with `git add` (staging is not committing) and run `argus-review --staged`. Fix `critical` and `warning` findings backed by evidence, then rerun the checks once. Run a check that takes more than about 5 minutes once, after the last edit, and never while step 6 drives the browser. A large diff is not a reason to skip a step: it is where review matters most.
6. **A screen, the runtime or the toolchain changed:** start the app and check the changed screen or its main path (the repo's `verify-<app>` skill when it has one).
7. **Report** the design choice, the size of the diff (`git diff --shortstat origin/<default-branch>`), the checks actually run and every skipped step with its reason, in at most 6 lines; when a pull request exists, the full check list goes in its body. Do not commit or push unless the user asked. Open a pull request only when asked, with `gh pr create` when the host's pull request tool fails on GitHub authentication. Never merge without permission.
8. **After a merge** (yours with permission, or one the user reports), close the branch with [`references/closing.md`](references/closing.md).

## Delegation

When you delegate part of the work, give the worker the file paths, the named data shape and the success criteria, and paste the rules that apply into the prompt: the worker does not see this skill. The scope of the brief is the ceiling, not the floor. Give parallel workers disjoint files: renames and edits of shared files stay with you. Argus and the final report stay with you: if the worker could not run argus-review, run it yourself on the branch before reporting.
