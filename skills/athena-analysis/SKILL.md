---
name: athena-analysis
description: 'When the user sends source material (Notion link, kanban card, mockups, specs) about a problem or feature and wants it understood and a solution recommended before building — "analyse ce ticket", "analyse ce problème", "regarde ce Notion et propose une solution", "athena: lien". Also when the user wants an existing conclusion double-checked ("pour être sûr", "vérifie").'
---

# Athena — Multi-source problem analysis with adversarial review

Athena, goddess of wisdom and strategy: gather every source, let independent analysts study the
problem, then let adversaries attack the result until only the best solution survives.

**Read-only.** Athena never edits source code, never moves kanban cards, never writes Notion
comments. The deliverable is an analysis report. Implementation starts only on explicit request
(hand off to `prd` or `hermes-feature`). Code meant for a pull request, even one asked for in the
first message and bug fixes included, follows `hermes-feature`'s finish order, `argus-review`
included; never write it inline from the analysis.

**Not for:** a known bug to fix and ship (fix it directly).

## Pipeline

### 0. Models and budget

Explorers use the newest Luna (Codex) or Sonnet (Claude) at effort high or above; analysts and
reviewers use Sol or Opus. Models used earlier in the conversation do not change these defaults; a
model or effort named by the user overrides the role default. Every
subagent prompt forbids spawning further subagents. Resolve real model IDs, overrides and the
delegation tool with [`references/budget.md`](references/budget.md#models).

After intake, the interpretation check of step 1 ends with one budget line: the size,
`N calls + up to <10-N> reserved` (targeted exploration, re-review), and the model/effort per role;
the report states the actual count. A request without repository claims can omit explorers. Then
stay quiet until the verdict: a subagent result gets no progress message unless it blocks the run
or corrects something already said. Under T3, each delegated child that ends wakes the thread:
while others still run, answer that wake-up with no text, or at most `<n>/<N> reçus`, never a
partial result. Native subagents launched in the foreground in one message avoid these wake-ups.

| Size | When | Explorers | Analysts | Reviewers | Initial total |
| --- | --- | --- | --- | --- | --- |
| Light | one source, low ambiguity | 2 if code is involved, otherwise 0 | 2 | 1 | 5 or 3 |
| Standard | default | 2 | 3 | 3 | 8 |
| Deep code | several repos, uncertain ownership, conflicting evidence | 3 | 3 | 3 | 9 |
| Deep UX/data | mockups or data migration need a separate analyst | 2 | 4 | 3 | 9 |

Use **at least 2 independent analysts and 1 fresh adversarial reviewer**, and **at most 10
subagents per run**, explorers and re-review included. Allocation rules at the limit:
[`references/budget.md`](references/budget.md#allocation).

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
   launched/finished, accepted objections, next step. As each subagent result arrives, record
   where it can be re-read (T3 child thread id, transcript or file path) and a short summary; save
   the full output to its own file only when it cannot be re-read later. After an interruption
   or context compaction, resume from it instead of restarting.
2. Inventory every input the user sent (links, files, images, pasted text). When the input is a
   list (a kanban column, several cards, "les cartes X, Y"), enumerate every item: each one gets its
   own dossier section and its own verdict. Read each type (Notion pages **with their comments**,
   kanban, mockups, Figma, Slack, GitHub) as [`references/sources.md`](references/sources.md) says.
3. Follow links **one hop** from each primary source (linked pages, relations, parent epic, sibling
   cards). Go a second hop only when the first hop is clearly central to the problem.
4. Write `$ATHENA_TMP/dossier.md` with the [dossier template](references/prompts.md#dossier-template):
   per source its URL, a faithful summary, verbatim quotes for requirements and decisions, and
   relevant comments with author and date. Copy images to `$ATHENA_TMP/images/`, listing each path with one line on what it shows.
5. Identify the target repo or collection of repos, following the Code section in
   [`references/sources.md`](references/sources.md#code). Record absolute roots, revisions, and
   relevant local changes in the dossier. Treat a module suggested by a ticket as a hypothesis,
   not the search boundary. Never analyze code from memory.

**Interpretation check (always, before fanning out):** no subagent starts before this block is
visible to the user. The message that launches the first subagents starts with it, as text placed
before its tool calls (a message with no tool call ends the turn, so do not send it alone). Four
short lines: what is understood and why the user wants it (in the user's terms, naming the concrete
thing: "the project's npm dependencies", not "provider libs"), the items in scope (one per
card/requirement), what is out of scope, and the budget line of step 0. Copy the block into
`state.md`. Record known user
preferences (stack, language, prior decisions in this conversation) in the dossier. Then:

- If another plausible reading would change the solution, or the dossier lacks something decisive
  (which repo, persona, contradictory specs with no tie-breaker, inaccessible link; for a
  deliverable that runs unattended, such as a scheduled prompt: where it runs, fresh worktree or
  persistent repo, and where its output goes, thread or file; the deliverable itself must be
  self-contained, with no "read thread X first" and no step waiting for approval), ask at most 2
  questions, each with a recommended default, and wait.
- Otherwise continue immediately in the same message.
- Before asking, search the card, its comments, linked cards and PRs for the answer.

Unreachable sources (MCP not authenticated, 403, quota) are reported, not silently skipped.

### 1.5. Repository exploration — establish facts before proposing changes

For repository-dependent requests, read [`references/exploration.md`](references/exploration.md)
and run at least two independent explorers with complementary scopes: **artifacts and discovery** (inventory from the whole product root, not the ticket's module),
**behavior and ownership** (contracts, callers, consumers, an existing path that already satisfies
the request), plus one when needed for a distinct repo, data model or uncovered dependency. Give each a
bounded question, exact roots/revisions, the dossier, exclusions and the
[explorer prompt](references/prompts.md#explorer-prompt), never another explorer's conclusions or a
proposed solution. Store results in `$ATHENA_TMP/exploration-ledger.md` (coverage, candidates,
traces, conflicts, gaps), close critical gaps with a targeted task using a changed search strategy,
and apply the reference's decision gates before spawning analysts.

### 2. Wave 1 — independent analysts (parallel)

Spawn the analysts chosen in the budget **in a single message** so they run concurrently. Each gets
the dossier, exploration evidence when applicable, repo roots/revisions, and a distinct angle
(angles and prompt in [`references/prompts.md`](references/prompts.md#analyst-prompt)): spec-first,
code-first, risk-first, plus product/UX or data when relevant.

Analysts return the prompt's structured analysis and never see each other's output.

### 3. Synthesis — the orchestrator drafts

The orchestrator (not a subagent) merges the analyses into `$ATHENA_TMP/draft.md`:

1. Reconcile the problem statement; flag where analysts disagree and which source settles it. A
   mockup detail that contradicts the written ticket goes to open questions; neither silently wins.
2. Verify every claim the solution rests on, including absence claims, search completeness, and
   proposed module ownership, against current files and exploration coverage. Apply the decision
   gates in [`references/exploration.md`](references/exploration.md#decision-gates). Keep unverified
   assumptions visible; an agent's confidence or agreement does not replace evidence.
   A figure computed from logs or data (count, duration, rate) carries its definition and the
   command that produced it, and is recomputed before it reaches the report, a PR or the chat.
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
order, not technical access isolation. Lenses and prompt in
[`references/prompts.md`](references/prompts.md#adversarial-reviewer-prompt): spec fidelity, code
reality, challenger (in a light run, the challenger also does the code-reality check).

If all analysts converged on one solution, their angles were too close: brief the challenger
harder. Each reviewer returns objections with severity (`critical` / `major` / `minor`), evidence, and a
suggested fix.

### 5. Verdict

For each objection, the orchestrator decides **accepted** or **rejected**, with a one-line reason
backed by evidence. Judge on evidence, not eloquence. A reviewer's "unverified" caveat stays
attached to its claim in the report; a recommendation resting on it becomes a question or a 🟡,
not a decision.

- If an accepted `critical` objection changes the solution, or an accepted `major` objection
  invalidates an absence claim or a required module change, revise the draft and run **one**
  re-review round with fresh reviewers left in the budget (at most 2, total stays at or below 10),
  prioritizing code reality for exploration objections. The original brief stays before search;
  previous objections, decisions and the revised draft go in the after-search block (with T3, a new
  `delegate_task` call and `clientRequestId`, never `t3_thread_send` on the child thread).
- Never run more than one re-review round. Remaining disagreements go to open questions.

### 6. Report

Write the report, progress messages, and questions **in the user's language** (the repo's language
rules apply to code, not to this report). Write `$ATHENA_TMP/report.md` with the structure in
[`references/prompts.md`](references/prompts.md#report-template), then copy the scratch dir to a
durable place: `<project root>/plans/athena/<YYYY-MM-DD>-<slug>/` when `plans/` is git-ignored
(`git check-ignore -q plans/` succeeds) or the project root is not itself a git repository;
otherwise to `~/.local/share/athena/<repo name>/<YYYY-MM-DD>-<slug>/`. Give the durable path in chat.

**The chat answer stands alone**, and holds only these parts, in this order: a 6-8 line summary
(problem, recommendation, what changed after review, key risk), then the questions, then the
verdict, then the report path, then the one-line next-step offer below. When the request covers several items, a table with one row per item
(item, verdict, change) replaces their prose in the summary. Source tables, evidence, review history
and per-agent detail stay in `report.md`. A bare link is not a summary. Number items with one label scheme across the whole answer (P1 for points, A1 for
actions, Q1 for questions), so the user can answer "Q1" instead of an ambiguous "1."

**Always close the chat answer with the feasibility verdict** (✅ Feasible / 🟡 To build or decide /
❌ Not feasible), one line per point, no prose around it, per item when the request covers several
cards. Every requirement from the dossier appears in exactly one list; definitions and the
ideation-request exception are in the [report template](references/prompts.md#report-template).

After the report path, offer the next step (PRD with `prd`, bug fix, opt-in spike, or
implementation).

### 7. After the report — follow-ups and verification

The orchestrator's memory of the run is not evidence. A follow-up question whose answer could
change a verdict, a recommendation, or a cited fact is answered only after checking current files
or sources (or with one targeted subagent within the remaining budget), and the answer says what
was checked. When a check overturns the report, say so plainly and update `report.md`. A reply
that is still ambiguous and would launch work outside this conversation (another thread, an
external service) gets a question first. When a follow-up writes the outcome into a file, attribute
to the user only what they said: a recommendation stays a recommendation.

**Verification mode** ("pour être sûr", "vérifie", a status question, or checking a conclusion
given outside a full run): one fresh explorer on the decisive facts and one fresh reviewer that tries to falsify the
conclusion, both read-only and without the conclusion in the before-search block. Output a table:
claim, verdict (confirmed / wrong / unverified), evidence. Escalate to a full run when a decisive
claim is wrong.
