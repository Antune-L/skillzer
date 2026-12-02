---
name: ariadne-verification
description: "When a repo has no scripted way for an agent to run the real app and prove a change, or its verification skill or feature map has drifted — 'ariadne', 'crée le skill de vérification', 'feature map', 'que l'agent teste lui-même dans l'app', 'mets à jour la carte des features'."
---

# ariadne-verification — give agents a thread through the app

> Ariadne gave Theseus a thread to find his way through the labyrinth and back. This skill gives every agent the same thread through the app: how to launch it, reach each feature and come back with proof.

The agent can write code; what keeps the human in the loop is that only the human runs it. This skill writes a **project-local verification skill** (`verify-<app>`) and a **feature map** so any agent can launch the real app, drive it like a user and attach evidence. It is the prerequisite for `talos-autopilot` and for any agent started by an event (an alert, a bug report) rather than by a prompt.

## When NOT to use

- Checking one change once in a browser → use `playwright-cli` (optional companion skill) directly (or the repo's browser guide).
- Writing a test suite → only when the user asks for tests; this skill produces a driver and a map, not tests.
- Reviewing a diff → `argus-review`.

## Modes

| Mode | Trigger | Output |
| --- | --- | --- |
| `create` (default when no `verify-*` skill exists) | "crée le skill de vérification" | `verify-<app>/` with `SKILL.md`, `features/`, helper scripts |
| `maintain` | drift suspected, after a large change, scheduled | one PR of map/harness corrections plus a list of product failures |

Put the generated skill where the repo's assistants read repository skills (`.claude/skills/`, `.agents/skills/`); if both are used, one copy and a symlink, never two diverging copies.

## Procedure (`create`)

1. **Interview the repo, not the user.** Surface (web, mobile, CLI, API), the documented dev command, ports, env variables, seed data, auth, existing harnesses (Playwright specs, scripts). Ask only what cannot be observed. If the checkout does not build or start, fix or report that first.
2. **Generate `verify-<app>/SKILL.md`** with five sections, each filled from the repo, no placeholder left. Contract and wording: [references/generated-skill.md](references/generated-skill.md).
   - **Launch** from an empty data directory to a *usable* state (migrations, seed), with readiness signal and teardown. Use per-worktree ports when the repo has them (optional companion skill: `daedalus-setup-worktree`).
   - **Doctor**: one read-only check that this instance is worth driving (process up, right build, port owned by this instance, sign-in valid).
   - **Drive** with stable handles: role and accessible name, label, `data-testid` or purpose-named data attribute. Never generated classes, hashes or child indexes.
   - **Evidence**: action and resulting state (before/after screenshots, a recording when the tool supports it), plus a read-only cross-check of side effects (row in the database, file written, email captured locally).
   - **Cleanup**: stop only what this run started; evidence survives cleanup at a named path.
3. **Script the mechanical part.** Sign-in, seeding, reaching a screen, collecting evidence become one executable helper the skill invokes. Without it every agent rebuilds the same tooling and throws it away. Judgment stays in the skill text.
4. **Seed the feature map**: `features/README.md` index plus one file per user-facing feature, starting with the 3 to 5 most used. Template: [references/feature-map.md](references/feature-map.md).
5. **Prove the generated skill**: run it end to end once (launch, doctor, drive one mapped feature, capture evidence, cleanup) and confirm the evidence still exists after cleanup. A generated skill never executed is a draft.
6. **Report** the files created, the proof run (commands and evidence paths) and what remains unmapped.

## Procedure (`maintain`)

Audit the source against the map in parallel (routes, components, commands added or removed), then one live pass driving every mapped feature serially on one instance. Triage each mismatch:

- the map describes something the app no longer shows the same way → **map drift**, fix the map;
- the app works but the harness cannot drive it → **harness gap**, fix the helper;
- the app is broken → **product failure**, report it, never "fix" it by editing the map.

Ship drift and harness fixes as one draft PR on a dedicated branch, unless the user granted more; list product failures separately with their evidence. Edit only the verification skill's own directory.

## Gotchas

- **Ready means usable, not "port open".** A database health check can pass while seeds still run; wait for a state an action can use.
- **Never weaken a journey to make it pass.** If seed data lacks a precondition, the journey fails and the reason goes in the feature's Gotchas.
- **Drive the real user path.** Internal setters, test-only endpoints and mocks prove the harness, not the feature. Mock only behind a production boundary that already isolates the external system.
- **Dry-run modes lie.** Verify what a "test mode" skips by observing (network, files, emails captured locally) instead of trusting its name. Never send a real email or message from a verification run.
- **Kill what you started, by PID or container name, never by process name**: other agents and the user may run the same app.
- **Several agents on one machine**: refuse to double-drive a shared instance; isolate ports and data per worktree or per run.
- **Engine choice matters**: a fast headless engine can prove layout but not every interaction; use the repo's browser verification guide, when it has one, before calling a visual check proven.
