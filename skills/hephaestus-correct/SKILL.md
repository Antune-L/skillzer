---
name: hephaestus-correct
description: "When agents keep making the same mistake in a repo and the user wants it made impossible, not re-explained — 'hephaestus', 'transforme cette correction en règle', 'les agents refont toujours la même erreur', 'encode ça dans le code', or after correcting an agent for the same thing twice."
---

# hephaestus-correct — turn repeated corrections into constraints

> Hephaestus forged chains even the gods could not break. This skill forges a repeated correction into something the next agent cannot get around.

Agents copy the nearest example, see only the files they open and take the shortest path that compiles. A rule written in `AGENTS.md` is a wish; a lint error, a type or a removed API is a wall. This skill finds mistake **classes** and fixes each at the highest level that holds.

## When NOT to use

- A one-off mistake that has not repeated. Fix it and move on: a class needs two occurrences.
- A bug in the product → fix it directly, or with `asclepios-bugfix` (optional companion skill, not in skillzer). A review of a diff → `argus-review`.
- Mining past transcripts for interventions → `mnemosyne-recall` first; it hands its classes here.

## Modes

| Mode | Trigger | Writes |
| --- | --- | --- |
| `fix` (default) | a named mistake, or "find what agents keep getting wrong" | code, checks, the rule table |
| `scan` | "scan", scheduled run, or a pattern to watch | only the ledger, never product code |

## Procedure (`fix`)

1. **Collect evidence.** Read recent commits, reverts, review threads (all three GitHub comment APIs, as in `minos-pr-feedback`), agent instruction files, comments that justify a workaround, and the ledger if one exists. Group into classes. A class counts once it has two occurrences with a citable source (sha, PR thread, transcript line).
2. **Pick the highest level that works** for each class, in this order. Details and examples: [references/levels.md](references/levels.md).
   1. **Architecture**: one owner per piece of state, one supported way per task, hidden internals so the wrong import fails, delete the old way and dead code an agent would copy.
   2. **Types**: make the bad state unrepresentable.
   3. **Lint or CI check** whose error message names the file, function or pattern to use instead. When the pattern is already widespread, fail only on new occurrences.
   4. **Test** of behavior, only when the user or the repo's rules ask for tests; otherwise report the gap and go to level 5.
   5. **Prose** in `AGENTS.md` last, only for judgment calls nothing can check, and only after a third occurrence.
3. **Prove the check.** Reapply one real past mistake (revert or a minimal reproduction) and show the new check fails on it with the expected message, then passes on the fixed code. A check never seen failing is not delivered.
4. **Run it where it binds.** The same command locally and in CI. A local hook alone can be skipped.
5. **Clean the existing occurrences** of the class, or record the remaining count when the ratchet (fail on new only) is chosen, so agents stop seeing the old pattern as the convention.
6. **Update the rule table** in the repo's `AGENTS.md`: one row per rule with what enforces it. Format in [references/levels.md](references/levels.md#rule-table). Remove a row once its mistake can no longer happen.
7. **One commit per class** on a dedicated branch (never the default branch), conventional message citing the evidence; open the PR as the repo's workflow expects.

## Procedure (`scan`)

Search for the patterns listed in the ledger header (or the one the user names) and **append** hits to the ledger, `docs/agent-ledger.md` unless the repo already has one: date, pattern, `file:line`, short excerpt. Do not fix anything. The ledger is a buffer: reading it every few days shows which hits are one class worth a structural fix, which a hit-by-hit fix would hide. Report the new hit count per pattern and stop.

## Report

Per class: evidence (two or more citations), level chosen and why the higher levels did not work, the proof run (command, failing output, passing output), occurrences cleaned or ratcheted, commit sha.

## Gotchas

- **Prose is the default failure.** Agents reach for a new `AGENTS.md` line because it is easy. If a check is possible, the prose line is not the fix; if it was already in `AGENTS.md` and the mistake repeated, that is proof prose did not hold.
- **The error message is the fix's interface.** "Forbidden import" sends the next agent to a workaround; "import `useCurrentUser` from `@app/auth` instead" sends it to the right code. Always name the replacement.
- **Exceptions are explicit.** A suppression sits on the offending line with a reason, an expiry date and a human's approval. A blanket disable is a deleted check. Never add an unjustified `eslint-disable`/`oxlint-disable`.
- **Comments that justify a workaround are evidence, not documentation.** A comment explaining why the quick fix was fine is where the class starts spreading; remove it with the fix.
- **Do not ship an unproven check.** A lint rule that never fired on a real past mistake may match nothing; prove it on the actual case.
- **Scan mode never edits product code.** Fixing hit by hit loses the pattern the ledger exists to reveal.
- **Repository conventions win** on naming, file placement and tooling: reuse the existing linter and CI before adding a new tool.
