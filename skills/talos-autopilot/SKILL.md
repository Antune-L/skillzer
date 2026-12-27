---
name: talos-autopilot
description: "When the user leaves agents working unattended (overnight, while away) on a task or a queue of independent PRs and wants verified results, possibly merged — 'talos', 'autopilot', 'je vais dormir, avance sur…', 'full autopilot'. Not for a milestone of features with one final PR (jalon) or one bug to fix (fix it directly)."
---

# talos-autopilot — unattended runs that stop on proof, not on time

> Talos, the bronze automaton, walked around Crete three times a day without a master. This skill lets agents work without the user watching, inside walls the user set before leaving.

Unattended work fails in two ways: it runs on "work on this for 4 hours" and produces motion, or it merges on green CI and produces silent regressions. This skill fixes both with a **contract** before the run and an **independent proof** before any merge.

## When NOT to use

- A milestone of features ending in one PR the user merges → `jalon` (optional companion skill, not in skillzer).
- One bug → find the root cause first (`systematic-debugging` when installed), then fix it directly. Reviewer comments on a PR → triage them, then fix the relevant ones directly.
- The repo has no way for an agent to run the app → `ariadne-verification` first. Autopilot without runtime proof only produces unchecked work faster.

## Readiness (check before starting, say which fail)

1. The task was done once by hand or watched, so "good" is known.
2. The agent has the tools the user would use: a `verify-<app>` skill, logs, the profiler.
3. Every stage can stop the line and hands over evidence.
4. Repeated failures from past runs were turned into checks (`hephaestus-correct`).

Any failing → run **attended** (the user watches), or `stack` mode only.

## 1. The contract

Write it in the repo's state document before any code, and show it to the user. Template: [references/contract.md](references/contract.md).

- **Goal** and **finish condition**: a predicate that can pass or fail ("zero callers of the old parser, parser fixtures pass, old API deleted"). A duration is never a finish condition.
- **Isolation**: one worktree or cloud sandbox per unit of work, off a named base.
- **Grant**: what the user pre-authorized (commit, push, open PR, merge which tier). Silence grants nothing, and "je vais dormir" removes questions about reversible choices only, never the grant limits. No grant covers touching the default branch directly or force-pushing a branch the run did not create (on its own branch, `--force-with-lease` pinned to the last pushed sha).
- **Budget**: tokens or wall time, and rounds per item.
- **Escape hatch**: "if truly stuck, stop and write up why".

## 2. The loop, per unit of work

Check the finish condition → make the smallest justified change → verify on the real artifact (tests plus the `verify-<app>` journey) → keep it if it helped, discard it if not → append one row to the **decision log** (time, item, decision, reason, evidence pointer, result). Format: [references/contract.md](references/contract.md#decision-log). The finish condition never relaxes to declare victory.

**Exits** (whichever comes first): finish condition true → done. Same failure output twice → stop the item, write what was tried and the next hypothesis, escalate. Budget spent → stop and report. Review disagreement on one point after two replies → escalate, do not loop.

## 3. Modes and merge authority

| Mode | Ends at | Merge |
| --- | --- | --- |
| `stack` (default) | each PR verified and green | the user merges in the morning |
| `full` | merged | only with an explicit grant for named items, only in the one-click-undo tier |

Gate by the cost of undo, decided before the run, never by the agent's confidence. Tiers and examples: [references/merge-gate.md](references/merge-gate.md).

In `full` mode a PR merges only when **all** hold: an independent verifier (fresh context, never the author) proved the behavior live at the exact head commit, or at a verified sha whose diff to the head a §4 light check found wording-only; CI is green on that same commit; required reviews and branch protections are satisfied (never bypassed, never self-approved); the merge is pinned to the verified commit (`gh pr merge --auto --squash --match-head-commit <sha>`). Anything that loosens a gate (raised budget, new allowlist entry, disabled or skipped check) stops the item for the user.

## 4. Queues

- One owner agent per PR, branched off the base, never stacked unless one builds on another.
- Owners work in parallel, their heavy checks do not: one typecheck, whole-package lint, test suite or build at a time on the machine, through the `heavy-check` skill when it is installed. Put this rule and the script path in every owner's brief.
- Batch related items under one coordinator before fanning out: a burst of similar reports often has one root cause, and one agent per report duplicates fixes.
- A full verifier panel runs once per PR at the code-ready head; a rebase or minor fix gets one verifier. A wording-only change after verification gets one light check: an independent verifier confirms that the diff from the verified sha to the new head touches only text no test or code reads, and its verdict names the new head sha. The merge gate in §3 always applies to the final head.
- After each merge, close the item with [references/closing.md](references/closing.md) when the Grant includes deleting own merged branches; otherwise list its commands in the morning report.
- When the host's pull request tool fails on GitHub authentication, run the same operation with `gh`; never switch accounts or tokens.
- Probe agents by their side effects (commits, log rows), not their status text; an owner with nothing new past its expected runtime is stuck and is replaced from its last pushed state.

## 5. Morning report

Write in the user's language, short: per item the state (merged, verified and waiting, stopped and why), evidence links, in `full` mode the merged commits so the user can sample them, decisions that need the user (with a recommended answer), and anything that loosened a gate. Point to the decision log rows that deserve scrutiny first. Then suggest `hephaestus-correct` for any failure seen in two items.

## Gotchas

- **`--auto` needs the repository setting "Allow auto-merge"**. Check the setting before the run.
