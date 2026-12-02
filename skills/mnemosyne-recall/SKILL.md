---
name: mnemosyne-recall
description: "When the user wants context rebuilt from past Claude Code or Codex sessions, or wants their repeated corrections mined into rules and skills — 'mnemosyne', 'reprends le contexte de mes sessions sur…', 'qu'est-ce que je corrige tout le temps', 'fais un skill de ma façon de travailler'."
---

# mnemosyne-recall — past sessions as the real process

> Mnemosyne, mother of the Muses, held all memory. This skill reads what actually happened in past sessions instead of what anyone remembers happened.

Past transcripts are the process materialized: every place the user had to step in is a step the environment does not cover yet. This skill has two modes.

## Modes

| Mode | Trigger | Output |
| --- | --- | --- |
| `recall` | "reprends le contexte sur <topic>", starting or resuming work | a short current-state brief, in chat |
| `harvest` | "qu'est-ce que je corrige tout le temps", periodic | a table of intervention classes routed to the layer that owns each fix |

## When NOT to use

- Auditing a skill's quality and friction → `audit-agents-skills` (its usage phase reads the same transcripts for one skill).
- Fixing the classes found → `hephaestus-correct` for code constraints; this skill only finds and routes them.
- The state is already in a state document or a shared state store (such as an MCP notebook) → read that first; transcripts complement it.

## Where transcripts live

Commands and formats: [references/transcripts.md](references/transcripts.md). Claude Code writes `~/.claude/projects/<cwd with every non-alphanumeric character replaced by ->/*.jsonl`; Codex writes `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl`, and older ones under `~/.codex/archived_sessions/`, with the working directory in their first `session_meta` line. Scope to the current repository's sessions unless the user names others.

## Procedure (`recall`)

1. List the repo's sessions from the last 30 days (or the period asked), newest first.
2. Grep the user messages and final assistant messages for the topic; open only matching sessions, never whole files (they are large: use `jq` filters and `rg`).
3. Cross-check against the current state: `git log` since the last matching session, open PRs, the state document. The repo wins over a transcript when they disagree.
4. Reply with a brief: what was decided (with session date), what was done and verified, what failed and was abandoned (dead ends, so they are not retried), open questions, the next action. Cite the session file and date for each point.

## Procedure (`harvest`)

1. Extract real user messages only (skip injected context blocks, tool results and skill listings).
2. Flag interventions: corrections ("non", "pas comme ça", "plutôt", "refais", "tu as oublié", "attention", "je t'ai déjà dit"), repeated instructions across sessions, rejected or reverted outputs, and manual steps the user performs after every run.
3. Group into classes; a class needs two or more sessions for a code or tool fix, three for a new line of prose in an instruction file. Quote each occurrence briefly with its date.
4. **Route each class to the layer that owns it** (details: [references/transcripts.md](references/transcripts.md#routing)):
   - a mistake code can prevent → `hephaestus-correct` (lint, type, architecture);
   - a missing capability (could not see logs, could not run the app) → a tool or `ariadne-verification`;
   - a repeated workflow the user explains each time → a new skill or a gotcha in an existing one;
   - a preference about how to talk to the user → the user-level instruction file;
   - an approach retried after failing → a "never" entry in the repo's state document.
5. Present the table, recommend the top three by frequency, and apply only what the user approves.

## Gotchas

- **A name grep finds mentions, not events.** Skill listings and injected instructions appear in every transcript; filter on message type and role before counting.
- **Transcripts contain secrets and private data.** Never copy tokens, emails, keys or customer data into a brief, a rule or a skill; quote the minimum needed.
- **Old decisions can be stale.** Always reconcile with the current code and state document; report a disagreement instead of resurrecting an abandoned decision.
- **Codex logs injected context as user messages.** Use the prefix filter in the reference and spot-check: otherwise `AGENTS.md` text and permission notes count as user corrections.
- **Read across projects only when asked**: other repositories' sessions may hold other clients' data.
- **Harvest proposes, it does not edit**: a rule written from one angry message over-fits. Two sessions minimum, and the user approves each change.
- **A lesson in a prompt is a hope; the same lesson as structure holds.** Prefer the code or tool route over a new line of prose whenever one exists.
