---
name: athena-analysis
description: 'When the user sends source material (Notion link, kanban card, mockups, specs) about a problem or feature and wants it understood and a solution recommended before building — "analyse ce ticket", "analyse ce problème", "regarde ce Notion et propose une solution", "athena: lien". Also when the user wants an existing conclusion double-checked ("pour être sûr", "vérifie").'
---

# Athena — Multi-source problem analysis with adversarial review

Athena, goddess of wisdom and strategy: gather every source, let independent analysts study the
problem, then let adversaries attack the result until only the best solution survives.

**Read-only.** Athena never edits source code, never moves kanban cards, never writes Notion
comments. The deliverable is an analysis report. Implementation starts only on explicit request
(hand off to `prd`, `asclepios-bugfix`, or inline work).

**Not for:** raw client feedback to reproduce in a browser (`chiron-client-feedback`), a feature
idea with no source material that should end in a PRD (`plan-feature`), a known bug to fix and
ship (`asclepios-bugfix`), or a two-way technical question (`paris-research`).

## Pipeline

### 0. Resolve models by role

Use **Luna for Codex exploration** and **Sonnet for Claude exploration**, choosing the newest
available version in that family, with reasoning effort **high or above** passed explicitly on
every explorer call. Prefer a fast execution/service setting when supported; speed and reasoning
depth are different options. Models used earlier in the conversation do not change these
defaults. Keep Sol (Codex) or Opus (Claude) for solution analysts and adversarial reviewers. Escalate
a difficult ownership or contract question to a stronger available model; each escalation counts
as a budgeted call. Use a general-purpose agent capable of reading complete non-sensitive source files.

A model or effort named by the user ("opus med", "sol high") overrides the role default for the
roles it targets (analysts and reviewers unless exploration is named; a model named for
"subagents" in general covers every role; explorers never go below high effort): pass it through the tool's effort/reasoning parameter on every call, and say so
when the tool has no such parameter. Every subagent prompt forbids spawning further subagents;
nested spawns escape the budget.

When the `t3-code` MCP is present, call `orchestrator_capabilities` once and select actual model
IDs from its live catalog, including custom models. Prefer native subagent tools for same-provider
work when they support the selected model; otherwise use `delegate_task`, including cross-provider
work. Without T3, inspect the native tool's supported models. Never invent model IDs or options.
If the preferred model is unavailable, choose an available equivalent and report the substitution.
If delegation is unavailable, report the missing independent validation rather than inventing it.

### Budget — depth follows evidence

Size the initial run after intake and announce it in one line: size, `N calls + up to <10-N>
reserved` (targeted exploration, re-review), and the model/effort per role. The report states the
actual count. Code exploration is a separate phase before solution design; a request without
repository claims can omit explorers.

| Size | When | Explorers | Analysts | Reviewers | Initial total |
| --- | --- | --- | --- | --- | --- |
| Light | one source, low ambiguity | 2 if code is involved, otherwise 0 | 2 | 1 | 5 or 3 |
| Standard | default | 2 | 3 | 3 | 8 |
| Deep code | several repos, uncertain ownership, conflicting evidence | 3 | 3 | 3 | 9 |
| Deep UX/data | mockups or data migration need a separate analyst | 2 | 4 | 3 | 9 |

Use **at least 2 independent analysts and 1 fresh adversarial reviewer**, and **at most 10
subagents per run**, explorers and re-review included. Respect the platform's concurrent limit.
The final spare slot is reserved for re-review; other spare slots can fund targeted exploration.
These are initial allocations: reduce or combine noncritical lenses when more discovery is needed,
while retaining the minimum analysts/reviewer. At nine allocated calls, no new exploration task can
consume the reserved tenth call. A deep run may therefore report a gap without attempting it twice.
When code and UX/data both need depth, combine a lens to retain the reserved review call.
At the limit, report the unresolved claim and its consequence instead of declaring coverage complete.

A pass below the minimum is not an Athena analysis. If one is given anyway (time, scope), label it
**"quick opinion, unverified"** and offer the full run; later errors cluster in such passes.
Checking an existing conclusion, or a status question ("les changements ont-ils été faits ?",
"est-ce déployé ?") with no solution to design, uses the lighter verification mode of step 7.

### 1. Intake — build the dossier

The orchestrator gathers sources itself, so every subagent reads the same material and no
subagent depends on MCP access it may not have.

1. Create a scratch dir: `ATHENA_TMP=$(mktemp -d "${TMPDIR:-/tmp}/athena.XXXXXX")`. Echo the path
   and carry it literally into later commands (env does not persist across Bash calls).
   Keep `$ATHENA_TMP/state.md` current at each phase: request, interpretation, budget, calls
   launched/finished with their output paths, accepted objections, next step. Save every subagent
   output verbatim to its own file (`explorer-<scope>.md`, `analyst-<angle>.md`,
   `review-<lens>.md`) as soon as it arrives, before summarizing or merging it. After an interruption
   or context compaction, resume from it instead of restarting.
2. Inventory every input the user sent (links, files, images, pasted text). When the input is a
   list (a kanban column, several cards, "les cartes X, Y"), enumerate every item: each one gets its
   own dossier section and its own verdict. For each type, follow
   [`references/sources.md`](references/sources.md): Notion pages **and their relevant comments**,
   Notion databases used as kanban (related cards), the board connector (kanban MCP), mockups and
   screenshots, Figma, Slack threads, GitHub issues/PRs.
3. Follow links **one hop** from each primary source (linked pages, relations, parent epic, sibling
   cards). Go a second hop only when the first hop is clearly central to the problem.
4. Write `$ATHENA_TMP/dossier.md` using the template in
   [`references/prompts.md`](references/prompts.md#dossier-template): one section per source with its
   URL, a faithful summary, verbatim quotes for requirements and decisions, and the relevant
   comments with author and date. Copy images to `$ATHENA_TMP/images/` and list their paths with a
   one-line description of what each shows.
5. Identify the target repo or collection of repos, following the Code section in
   [`references/sources.md`](references/sources.md#code). Record absolute roots, revisions, and
   relevant local changes in the dossier. Treat a module suggested by a ticket as a hypothesis,
   not the search boundary. Never analyze code from memory.

**Interpretation check (always, before fanning out):** the message that launches the first
subagents starts with visible text, not only the dossier, placed before its tool calls (a message
with no tool call ends the turn on both Claude and Codex, so do not send it alone). Three short lines: what is understood
(in the user's terms, naming the concrete thing: "the project's npm dependencies", not "provider
libs"), the items in scope (one per card/requirement), and what is out of scope. Record known user
preferences (stack, language, prior decisions in this conversation) in the dossier. Then:

- If another plausible reading would change the solution, or the dossier lacks something decisive
  (which repo, persona, contradictory specs with no tie-breaker, inaccessible link; for a
  deliverable that runs unattended, such as a scheduled prompt: where it runs, fresh worktree or
  persistent repo, and where its output goes, thread or file; it must be self-contained, so no
  "read thread X first" and no step waiting for approval), ask at most 2
  questions, each with a recommended default, and wait.
- Otherwise continue immediately in the same message, adding the budget line (size, calls +
  reserved, model/effort per role); the posted interpretation lets the user interrupt early.
- Before asking, search the card, its comments, linked cards and PRs for the answer.

Unreachable sources (MCP not authenticated, 403, quota) are reported, not silently skipped.

### 1.5. Repository exploration — establish facts before proposing changes

For repository-dependent requests, read [`references/exploration.md`](references/exploration.md)
and run at least two independent explorers with complementary scopes:

- **Artifacts and discovery**: start the filename/extension inventory at the whole product root,
  including nested services, with explicit exclusions. Then inspect relevant resources, fixtures,
  configuration, schemas, and domain/provider matches; do not inherit the ticket's module boundary.
- **Behavior and ownership**: trace the existing behavior, contracts, callers and consumers across
  modules; look for configuration, reuse, or an existing path that already satisfies the request.
- **Additional explorer when needed**: a distinct repo, data model, or uncovered dependency.

Give each a bounded question, exact roots/revisions, dossier, exclusions, and the explorer prompt
in [`references/prompts.md`](references/prompts.md#explorer-prompt), without another explorer's
conclusions or a proposed solution. Store factual results in `$ATHENA_TMP/exploration-ledger.md`: search
coverage, inspected candidates, behavior traces, conflicting evidence, and remaining gaps.

Before solution design, resolve critical gaps with a targeted task using a changed search strategy.
Apply the reference's decision gates and escalation limits; finish this evidence phase before
spawning solution analysts.

### 2. Wave 1 — independent analysts (parallel)

Spawn the analysts chosen in the budget **in a single message** so they run concurrently. Each gets
the dossier, exploration evidence when applicable, repo roots/revisions, and a distinct angle
(prompts in [`references/prompts.md`](references/prompts.md#analyst-prompt)):

- **Spec-first**: what exactly is asked, according to docs, comments, and mockups; contradictions
  between sources; acceptance criteria; edge cases the sources imply but do not state.
- **Code-first**: establish the actual owner and behavior (`file:line`), existing mechanisms to
  reuse, constraints (data model, permissions, API contracts), and minimal changes justified by
  the exploration decision gates.
- **Risk-first**: what could go wrong (regressions, consumers, migrations, permissions, performance,
  pre-existing data), and which solution shape minimizes that risk.
- **Product/UX or data** (when relevant): user flows and states from the mockups, or the data
  model, migration, and backfill implications, whichever dominates the problem.

Each analyst must return the structured analysis defined in the prompt (problem statement,
requirements with source, current-state findings with `file:line`, proposed solution, risks,
open questions, confidence). Analysts never see each other's output.

### 3. Synthesis — the orchestrator drafts

The orchestrator (not a subagent) merges the analyses into `$ATHENA_TMP/draft.md`:

1. Reconcile the problem statement; flag where analysts disagree and which source settles it.
2. Verify every claim the solution rests on, including absence claims, search completeness, and
   proposed module ownership, against current files and exploration coverage. Apply the decision
   gates in [`references/exploration.md`](references/exploration.md#decision-gates). Keep unverified
   assumptions visible; an agent's confidence or agreement does not replace evidence.
3. Pick one candidate solution; graft the best points from the others and say which.
4. Test it against 2-3 real instances found in the sources or code (the user's actual projects,
   data rows, cards, payloads). A candidate with no gain on real cases is rescoped or rejected.
5. List the assumptions the candidate depends on. When the decisive risk is runtime behavior
   (concurrency, CLI/tooling versions, migration on real data), say static analysis cannot settle
   it and propose an opt-in spike (local run, separate database) in the report; never run it unasked.
6. Recheck freshness before the report: if a source or the target branch changed during the run
   (card merged, new comment), update the dossier and flag what it changes.

### 4. Wave 2 — adversarial review (parallel)

Spawn the fresh reviewers chosen in the budget in a single message (a light run uses only the
challenger). Give them the raw-source dossier, repo roots/revisions, and decision-gate reference,
then a marked after-search block containing the draft and exploration ledger. Do not give analysts'
raw outputs. Code reviewers search before reading that block; this independence relies on prompt
order, not technical access isolation. Lenses (prompts in [`references/prompts.md`](references/prompts.md#adversarial-reviewer-prompt)):

- **Spec fidelity**: does the draft cover every requirement, comment decision, and mockup detail?
  Did it misread or invent anything?
- **Code reality**: independently search for existing artifacts and alternative implementation
  paths, then apply the exploration decision gates and re-verify decisive `file:line` claims,
  hidden consumers and side effects. In a light run, the challenger also performs this code check.
- **Challenger**: argue the draft is the wrong solution; propose a simpler or more robust
  alternative and make the strongest case for it.

Each reviewer returns objections with severity (`critical` / `major` / `minor`), evidence, and a
suggested fix.

### 5. Verdict

For each objection, the orchestrator decides **accepted** or **rejected**, with a one-line reason
backed by evidence. Judge on evidence, not eloquence.

- If an accepted `critical` objection changes the solution, or an accepted `major` objection
  invalidates an absence claim or a required module change, revise the draft and run **one**
  re-review round with fresh reviewers left in the budget (at most 2, total stays at or below 10),
  prioritizing code reality for exploration objections. Include the original brief before search;
  put previous objections, decisions, and the revised draft in the after-search block of the new
  prompt (with T3 `delegate_task`, use a new call
  and a distinct `clientRequestId`, never `t3_thread_send` on the child thread).
- Never run more than one re-review round. Remaining disagreements go to open questions.

### 6. Report

Write the report, progress messages, and questions **in the user's language** (the repo's language
rules apply to code, not to this report). Write `$ATHENA_TMP/report.md` with the structure in
[`references/prompts.md`](references/prompts.md#report-template), then copy the scratch dir to a
durable place: `<project root>/plans/athena/<YYYY-MM-DD>-<slug>/` when `plans/` is git-ignored
(`git check-ignore -q plans/` succeeds) or the project root is not itself a git repository;
otherwise keep it in the scratch dir and say it is temporary. Give the durable path in chat.

Report sections:

- **Problem understood**: plain language, 3 to 5 sentences, with the sources that define it.
- **Related items**: linked cards, tickets, and pages found during intake, and why they matter.
- **Current state in the code**: key `file:line` findings and existing artifacts, with the roots,
  revision, coverage limits, and distinction between static evidence and runtime validation.
- **Recommended solution**: the approach, touched areas, and key steps, not a full implementation.
- **Regressions and cascade effects** (whenever code or data changes): impacted consumers,
  pre-existing data, other features sharing the code path, and how to check each.
- **Rejected alternatives**: one line each with the reason.
- **Adversarial review outcome**: accepted objections and how they changed the solution.
- **Out-of-scope findings**: issues found but not asked for; never mixed into the verdict.
- **Risks and open questions**: max 2 questions, each with a recommended default, phrased as a
  plain decision without internal jargon, never re-asking a decision already made.
- **Messages to send** (only when a client, PO, or teammate must act): one short ready-to-paste
  message per recipient.

**The chat answer stands alone**: a 10-15 line summary (problem, recommendation, what changed after
review, key risk), then the questions, then the verdict, then the report path. A bare link is not a
summary.

**Always close the chat answer with the feasibility verdict**, one line per point, no prose around
it, per item when the request covers several cards:

- **✅ Feasible**: can be done now, with its condition when there is one ("if the API exposes X").
- **🟡 To build or decide**: possible but needs new work not yet scoped, a missing validation, or a
  decision (name who decides).
- **❌ Not feasible**: impossible as asked, with the evidence (technical limit, contradicts another
  requirement). "Not built yet" is never ❌.

Every requirement from the dossier appears in exactly one list. Base the classification on the
post-review solution, not on the analysts' first opinion. Missing evidence is not a technical
impossibility: it is 🟡 with the observed blocker, rather than claiming an artifact or behavior
does not exist. For an open-ended or ideation request with no
requirements, replace the verdict with a ranking (impact, effort, prerequisite) of the ideas.

After the verdict, offer the next step (PRD with `prd`, fix with `asclepios-bugfix`, opt-in spike,
or implementation).

### 7. After the report — follow-ups and verification

The orchestrator's memory of the run is not evidence. A follow-up question whose answer could
change a verdict, a recommendation, or a cited fact is answered only after checking current files
or sources (or with one targeted subagent within the remaining budget), and the answer says what
was checked. When a check overturns the report, say so plainly and update `report.md`.

**Verification mode** ("pour être sûr", "vérifie", a status question, or checking a conclusion
given outside a full run): one fresh explorer on the decisive facts and one fresh reviewer that tries to falsify the
conclusion, both read-only and without the conclusion in the before-search block. Output a table:
claim, verdict (confirmed / wrong / unverified), evidence. Escalate to a full run when a decisive
claim is wrong.

## Gotchas

- In Notion, sort comments by date and treat the latest decision as authoritative.
- `notion-get-comments` hides resolved discussions by default.
- **Block-level comments are hidden by default.**
- **Convergent analysts are a weak signal.** If all analysts propose the same solution, the
  angles were too close; the challenger reviewer becomes the most important one, so brief it harder.
- Files may be in misspelled directories.
- **Mockups are not specs.** Visual details in a mockup that contradict the written ticket go to
  open questions; do not let either silently win.
- "Libs de provider" was analyzed as the CLI binary instead of the project's dependencies, after 10 subagents.
