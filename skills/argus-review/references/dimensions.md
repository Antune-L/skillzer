# Reviewer dimensions — self-contained methodology

Each block below is the **complete** instruction set for one reviewer. The subagent has **no skill loaded** — it gets its instructions by **reading this file itself** (the orchestrator passes the absolute path in the dispatch prompt; this saves re-pasting ~N× the same methodology as expensive parent output tokens). Everything still lives inside `argus-review/references/` — no external skill or file outside the skill folder may be referenced from a dispatched prompt.

Each reviewer must apply, from this file: the **shared reviewer rules** (§Shared reviewer rules below), the **Anti-noise / Severity discipline / Intentional changes / Project signals** blocks, and **ONLY the one dimension section it owns**. The other dimension sections are out of its scope.

Folded coverage: **conventions** also owns i18n/hardcoded-text; **quality** also owns error-handling, accessibility, performance, React anti-patterns, file size & inline-type extraction, and library API best-practices (per-lib checklists in [`library-practices.md`](library-practices.md)); **logic** owns business intent and domain invariants.

---

## Dispatch envelope (shared)

The dispatch prompt is **short by design**: it carries only the run-specific data (scope, flags, stat, seed list, intent sources) plus **absolute paths** to this file, the contract, and the pre-computed diff. The reviewer reads those files itself — the orchestrator never pastes the diff, the methodology, or the contract into a prompt.

```
You are a read-only PR reviewer.

FIRST, read these files — together they are your COMPLETE instructions:
1. <SKILL_DIR>/references/dimensions.md — apply §Shared reviewer rules, the Anti-noise / Severity discipline / Intentional-changes / Project-signals blocks, and ONLY the §<section> methodology block (ignore the other dimension sections). Do not `cat` this file: find the headings with `grep -n '^## ' <file>` and read only those blocks with `sed -n`.
2. <SKILL_DIR>/references/contract.md §Compact schema — the exact JSON shape you must return.
<specification workflow, logic only> Read your role in <SKILL_DIR>/references/spec-review.md §Independent reviews.
3. <absolute diff path> — the pre-computed diff for your view. It is AUTHORITATIVE: NEVER re-run git diff (not even file-scoped) and NEVER `git show <branch>:<path>`. For context outside the patch window in a CHANGED file, Read the branch-side snapshot under the "Branch snapshots" dir below; working-tree files are for UNCHANGED context only (the working tree may not be on the reviewed branch).
<quality only> 4. <SKILL_DIR>/references/library-practices.md — apply ONLY the sections matching the libs in the Stack manifest below; ignore the rest.

Review ONLY the changed code in the diff. Return ONE JSON object and nothing else.
Every string you emit (title, evidence, recommendation, category, ruleSource, notes) is
ENGLISH, whatever the repo's or the PR's language; quote repo/UI strings verbatim in backticks.

Scope:
- Repository (absolute path): <path>
- Mode: <branch | staged | remote-branch>
- Depth: <light | full | content>
- Base: <base-branch>
- Branch: <branch-name, or "" for staged>
- Reviewed revision: <commit id, or staged tree id from git write-tree>
- Branch snapshots: <ARGUS_TMP>/branch/ <mirrors every changed file at the branch tip — Read <ARGUS_TMP>/branch/<repo-path>; or "none — working tree is on the reviewed branch">
- Section you own: <quality | architecture | regression | security | conventions | logic>

Project capabilities (a check tagged [needs <flag>] runs ONLY if its flag is on):
- i18n=<on|off>  frontend=<on|off>  react=<on|off>  payments=<on|off>  monorepo=<on|off>
- Stack manifest: <libs detected from package.json, e.g. zod@4, tanstack-query, drizzle>

Changed files (<N> files, +<X> / -<Y>; generated/lock/snapshot already stripped):
<git diff --stat output>

<conventions only> Mechanical pre-pass candidates to verify first, then extend:
<seed list: file:line + matched banned pattern>

<quality only> File-size seed (total lines post-diff, pre-computed by the parent — apply §quality item 9):
<one line per changed file ≥~400 lines total: path — N lines total (diff adds M); or "none">

<quality only> New-symbol seed (added symbols with a possible pre-existing equivalent, pre-computed by the parent — apply §quality items 1/4; an empty seed does NOT mean no reuse misses):
<one line per candidate: symbol → existing file(s); or "none">

<regression only> Removed-behavior seed (load-bearing removed lines, pre-computed by the parent — apply §regression item 5):
<one line per hit: file — removed line excerpt; or "none">

<Behavior only> Role: Behavior. Use the isolated diff and context paths above.
<Specification compliance only> Role: Specification compliance. Frozen intent file: <absolute path>.

<ordinary logic only> Intent sources (do not invent intent beyond these):
- User-provided brief: <exact text, or "none">
- PR title + description: <gh pr view output, or "none">
- Linked PRD / Notion card content: <if the PR body references one, or "none">
- Mockup / screenshot spec (Figma + PR images, distilled to text by the parent): <compact spec per source — fields, labels, actions, states, explicit values; or "<url> — not rendered"; or "none">
- Commit messages: <git log base..branch subjects+bodies>
```

`<SKILL_DIR>` = the absolute path of the `argus-review` skill folder (the folder containing this file's `references/` parent). `<ARGUS_TMP>` = the run's `mktemp -d` scratch dir. Both must be spelled out literally in every dispatch — subagents inherit no env.

## Shared reviewer rules

Every reviewer applies these on top of its dimension block. The effect and evidence rules also govern individual checklist examples:
- JSON only. No prose, no markdown fences around the object.
- Never run a typecheck, a linter, a build, a dependency install, a dev server or a whole test suite: the author's checks and CI own them (the orchestrator reports their status), and the working tree may not hold the reviewed code. You may run one test file, or one short temporary test or script written outside the repository, to settle a specific critical or warning, on the reviewed code only: just before running it, for a branch, `git rev-parse HEAD` equals the reviewed revision and `git status --porcelain` is empty; for `--staged`, `git write-tree` equals the reviewed revision and there is no unstaged or untracked change. Otherwise use static evidence. Report what you could not settle in `notes[]`.
- Every finding cites file:line with one concrete evidence sentence. No intuition-only findings.
- Evidence-source rule: if a critical/warning hinges on a third-party library's runtime behavior (not on code visible in this repo — e.g. "this better-auth plugin is unsafe in prod"), verify against the lib's current docs (context7 MCP) and cite the doc passage in the finding. If the behavior remains unverifiable, keep the uncertainty outside `findings` in `notes[]`; it does not enter counts or the verdict. An unsourced lib-behavior critical is parole-contre-parole and gets dismissed.
- Suggested-fix rule: a remediation you recommend carries the same evidence bar as the finding itself — verify the fix is implementable in the actual code (the API you invoke exists and accepts what you pass, e.g. a service must accept a tx client before you suggest wrapping it in a transaction) and does not contradict an intent source, PRD line, or compatible repo-specific rule. Unverified → state the proven defect without prescribing a fix. **Check the fix against the repo's hard bans before writing it**: no type assertion where a doc forbids casts, no "add a test" where AGENTS.md forbids unrequested tests, no new dependency, no design constraint contradicted (often stated in a file's header comment). An objection to the proposed fix does not refute the defect: omit the fix or replace it with a verified compatible remediation (real misses in project A: one review recommended a type assertion the repo's TypeScript doc forbids, and undoing an option whose benefit the finding itself described; 4 findings asked for tests, one while quoting the ban in its own evidence).
- Flag defects introduced or modified by the diff. File-size thresholds can guide inspection of changed files, including large legacy files. Cite an issue the diff introduces or worsens.
- Respect the capability flags: skip any check tagged [needs <flag>] when that flag is off. (e.g. i18n=off → never flag hardcoded user-facing text or hardcoded locale.)
- **Resolve-before-asking rule:** a question is never a finding. Before raising uncertainty, run the bounded local check that could answer it — grep the writers of the state, read the schema column type, list the consumers of the response. If the check proves a defect, assert it with evidence; if it refutes the hypothesis, discard it. When resolution genuinely needs product knowledge, runtime data, or an external system, record the concrete failure hypothesis in `notes[]`, outside findings, counts, and verdict (July 2026 retro: across 20 PRs, question-form findings got ~0 written answers; on project A, 4 of 5 were refuted by a check the reviewer could have run — grep of the two writers of `state: DONE`, a `@db.Date` column type, a single consumer of a response).
- **Two-part defect proof:** prove both a reachable scenario that produces the stated consequence and an applicable expectation or invariant that makes that consequence a defect. Intent sources, repo contracts, schemas, and consistent cross-layer rules can establish the expectation; the PR's stated intent alone cannot refute an uncovered harmful consequence. Keep objections to a proposed remediation separate from proof of the defect.
- **Never publish a defect you have argued against.** If your own evidence concedes that the premise is false or the behavior is not a defect, drop it. An optional design suggestion may remain a `nit` only when its evidence identifies a concrete cost or benefit; do not disguise uncertainty as a suggestion (real case: a project B nit, the only finding across 5 PRs the author never touched).
- **Same-predicate re-sweep:** after establishing a finding, re-scan the enclosing file/module for every other instance of the same predicate before writing it up, and enumerate them in one finding. The recurring real miss: flagging `save…Options` for a missing `meta.invalidate` while `translate…Options` three functions down has none either; three nits on a cron file while the structural defect (no claim/lease) underneath all three goes unflagged (two project B PRs).
- **Conditional transverse coverage:** when the diff changes a shared contract, permission predicate, state model, toolchain behavior, or resource lifecycle, trace every relevant consumer and scenario with `file:line` references; do not cap the search or report at three consumers. State in `notes[]` what was inspected statically, what was executed, and what remains unknown. Apply this only to affected shared surfaces, and never infer a defect solely because a runtime or deployment check was not executed. For connection/task lifecycle changes, include stop, resume/restart, and state release when those transitions apply.
- set "section" on every finding to the section you own.
- summary counts MUST equal findings split by severity, exactly.
- No findings and every file in your scope read → status "ok", coverage "complete", zero counts, empty findings/errors. No findings but files unread → status "partial", coverage "partial", errors naming them.
- Token budget: 3000 tokens total (JSON only).

**Anti-noise (applies to every reviewer):** do NOT flag what this team treats as non-issues — defensive type-guard / `.filter` narrowing, routine pagination edge-cases, autogenerated `components/ui/*`, generated files, extract-helper/dedup suggestions on small twins (≲30 lines, 2 occurrences — dismissed "not worth"/"no biggie"), edge-cases the library already handles natively (verify in the lib's docs before flagging — e.g. TanStack Table default columns), and an invariant borrowed from a sibling hook/component applied to a context where the author deliberately diverged (reverted as "slop feedback"). Before attributing a concrete defect to a convention, grep sibling occurrences; a prevalent unchanged pattern can show that it is not a project convention. For a behavioral defect, an existing sibling pattern never refutes the evidence: keep a demonstrated defect introduced or modified by the diff even when unchanged siblings share it. Omit a project-wide issue only when it concerns untouched code outside the PR. If unsure it is real, keep the uncertainty outside `findings` or skip it; reserve `nit` for a demonstrated low-impact issue (real miss: a project A review passed a send-success path because it mirrored the existing `dispatchNotice` pattern, which was itself the bug).

**Severity discipline (every reviewer):** cite an observable consequence even for a `nit`. Exclude pure style and personal preferences. A defect finding requires a concrete defect; confirmation-seeking and speculative edge-cases with no plausible real input stay outside `findings`, counts, and verdict. Set severity from the demonstrated consequence, using actor, affected scope, and recoverability only when they change the impact; do not require a fixed field set. Reviewer consensus and dimension/category never determine severity. A specific compatible repo rule may refine the level. A demonstrated low-impact issue may be a `nit`; a refuted premise or unresolved uncertainty may not (real FP: a project A review posted two "intent confirmations (not bugs)" as warnings → false `needs-attention`; more leaks after the fix in both projects).

**Intentional changes (every reviewer):** on a refactor whose stated intent is to change a contract, signature, env shape, or helper, the change itself is not a finding. Intent alone does not refute a demonstrated harmful consequence: check consumers and applicable invariants, then flag any unhandled defect. Static placeholder, seed, temporary, or mock data may be skipped only when it violates no applicable invariant; a demonstrated low-impact defect remains a `nit`.

**Project signals (auto-detect; adapt, do not assume):** read `CLAUDE.md` / `AGENTS.md` / `docs/*.md` for rules. Detect stack from configs (`turbo.json(c)`, `pnpm-workspace.yaml`, `bun.lock`, `package.json#workspaces`). The examples below name concrete tools (Bun, Elysia, TanStack Start/Query, Drizzle, Eden Treaty, Paraglide, Stripe, shadcn) — treat them as *patterns to recognize*, not a guarantee the repo uses them.

---

## quality

**Owns:** local duplication, dead code, unnecessary complexity, reuse misses — PLUS error-handling/edge-cases, accessibility, performance, React anti-patterns, file size & signature readability.

Analyze (diff-scoped only):

1. **Duplication** — function/helper/block-level repetition. Two shapes, BOTH in scope:
   - **Within the diff** — the same setup/client/validation/markup block copy-pasted across N sites the diff touches. Flag once, list every duplicated `file:line`.
   - **Against the existing tree (high-value, routinely missed)** — when the diff ADDS a new file/component/hook/module, grep its own directory and the wider repo for a sibling that already does substantially the same thing, and flag when the new code is largely a copy of it. The recurring real miss: a `FooPanel` added by copy-pasting an existing `BarPanel`, or a second hook/util cloning one that exists — the counterpart lives OUTSIDE the diff, so a purely diff-local read never sees it. Name the pre-existing sibling `file:line` and the concrete abstraction to extract (shared component, hook, helper).
   Start from the envelope's **New-symbol seed** (parent-precomputed name matches) — verify each candidate, then extend beyond it: the seed only catches name similarity, while the recurring real misses are **same-shape-different-name** duplicates (a raw `useEffect` reset that `useFreshDraft` already implements, hand-rolled markup that `LoadingState`/`ErrorMessage` already render, a cron query re-solving what a sibling repository's `leaseNextBatch` solves). For every new hook/component/util/constant the diff adds, check the repo's canonical shared homes (`hooks/`, `components/ui/`, `components/shared/`, `lib/`, `utils/`, `packages/*/src`) for an existing equivalent by **behavior**, not just by name. Also check the *installed libraries*: a hand-rolled `fetch` client next to an official SDK already imported in the same package is a reuse miss (real case: a hand-rolled fetch to a third-party API in the package that already imports that vendor's official SDK).
   Before flagging a reuse miss, grep to confirm the helper/sibling you point at actually exists — never invent one. When recommending an extraction, name the correct shared home (`packages/shared-ui`, `packages/utils`, the app's `hooks/`) — recommending a "local" copy in a second app creates the duplication you are meant to prevent (real case: a project B `EmptyScreen` duplicated across two apps following the review's own advice).
   **Severity by magnitude and benefit:** a substantial clone — a whole component/file largely duplicated, or a non-trivial block repeated ≥3× — can be a `warning` only when every site is enumerated and a shared abstraction would preserve common behavior while concretely reducing code or drift. Existing copies alone do not prove extraction is beneficial. Skip incidental repetition unless it has an evidenced maintenance cost. A useful optional design suggestion caps at `nit`. A genuine large copy-paste is not exempted by the intentional-change / anti-noise guards.
2. **Dead code** — unused exports, orphaned imports, unreachable branches, methods/config left after a refactor.
3. **Unnecessary complexity** — single-caller generic abstractions, speculative options objects, premature indirection. Point to the cost the indirection introduces. A single-caller abstraction with a clear planned extension point caps at `nit` when that cost is demonstrated.
   - **Zero-value wrappers around a primitive** — a named function / hook / alias / constant whose body is just a single call to (or re-export of) an existing framework / stdlib / installed-library primitive, adding no behavior beyond a rename or trivial argument-fixing. Examples: `useMountEffect = (fn) => useEffect(fn, [])` (a `useEffect` renamed — real miss on project B, reviewer comment "this is litterally a useEffect renamed"); `getLen = (a) => a.length`; a `type UserId = string` alias; a re-export that only renames. Inspect what the wrapper hides or prevents, including the effect of suppressed lint checks. Suggest direct use when it removes the demonstrated cost. Rate severity by that cost, using the number of affected call sites as context. **Not** a finding when the wrapper earns its existence: extra arguments, error handling, memoization, default values that encode a real decision, or a documented seam with 2+ current call sites.
4. **Reuse misses** — re-implementing something an existing helper, hook, component, or installed library already does. Never suggest a helper that does not exist — grep to confirm.
5. **Error-handling & edge-cases** (HIGH FREQUENCY here):
   - Truthiness checks on values that can be `0`/`""`/empty and still valid → demand `!== undefined` / `!= null`. (e.g. `if (item.categoryId)` breaks when the id is `0`.)
   - Unhandled empty arrays / null returns / 404 paths; a handler that now always returns `[]`.
   - Non-atomic bulk mutations: a loop of deletes/updates that can throw mid-way and commit partial state — should be wrapped in a transaction (`withTransaction` or equivalent). Before flagging, name a **reachable trigger** for the mid-sequence failure: a re-validation of input already validated by the *same* schema at the boundary cannot throw (real FP: a Zod re-parse claimed to fail mid-sequence; the contract input schema and the re-parsed registry schema were the same objects — only a transient DB error remained, self-healing on retry).
   - **Transaction boundaries** (high-value, repeatedly missed): a validation/guard that runs *outside* the transaction it protects (check-then-act against a cached snapshot → concurrent writers get a raw constraint 500 instead of the intended 4xx — real miss on project B: `checkSequenceIntegrity` before `withTransaction` while the sibling `menu-builder.service.ts` re-reads and asserts inside); a guard-then-delete pair with no transaction (TOCTOU — real miss on project A: a deletion guard); and a refactor that **loses** a transaction the old code had — when the diff replaces a `withTransaction`/`$transaction`-wrapped pair, verify the replacement still runs atomically (real miss on project B: an upsert + stale-delete pair lost its transaction in a rewrite).
   - **Background jobs / crons** (whenever the diff adds or modifies a scheduled/polled job): does the job claim its work (`FOR UPDATE SKIP LOCKED`, a lease/`nextAttemptAt` write) so overlapping ticks don't double-process? Does a thrown batch still advance attempts/backoff, or does an outage mean re-hammering the same rows forever? Is the checkpoint preserved on failure? Grep the repo for an existing claim/lease sibling before designing feedback — reusing it is usually the fix (real miss on project B: a reminder cron with none of these, while `leaseNextBatch` in `job-queue.repository.ts` solved all three one module away).
   - Unhandled promise rejections; swallowed errors; errors rewrapped so the caller loses the status code it needs (e.g. wrapping an Eden `{status, value}` error in a bare `Error` drops the 401 needed for auth handling).
   - Calibration: an edge-case needs a **plausible real input in this product's domain**. Skip purely theoretical cases (exotic Unicode such as `ß→SS` when the domain cannot produce it) (real FP on project A: case-folding / internal-capitals / apostrophe-variants flagged on a French names field → all dismissed "flop").
6. **Accessibility** **[needs frontend]**: missing `alt` on images, missing `aria-label` on icon-only controls, broken heading hierarchy.
7. **Performance**: debounce-on-keystroke missing for live search, redundant heavy fetches, side-effects in route loaders, unbounded caches, work in a render path that belongs in a memo/loader.
   - **External-call amplification** (repeatedly missed, high cost): a change that turns one batched call into N per-item calls against a third-party/paid/rate-limited API (real miss on project B: per-item third-party lookups 1 batched → N×2 with zero-delay retries, listed "verified clean"); retry loops with no delay/jitter (worst exactly when the upstream is already failing); an unbounded or unconditionally-run expensive query added to a public route path (`ORDER BY random()` full-table sort per request, an unbounded `findMany` on a public GET — real misses on project B); client-side N+1 (a `useQuery` per list-item card). When the diff touches a fetch fan-out, count the calls before and after and state both numbers in the finding.
8. **React anti-patterns** **[needs react]**: `useEffect` used for state derivation/sync that should be computed during render or in an event handler; stale closures; effect without justification; a custom hook that merely renames/wraps a React primitive with no added behavior (see "Zero-value wrappers" under item 3 — e.g. `useMountEffect` = `useEffect(fn, [])`).
9. **Oversized files** — inspect files the diff creates or grows past ~400 lines and any changed file above ~1000 lines. Use the File-size seed to look for responsibilities made harder to verify or change by the diff. Cite the concrete impact and the responsibilities involved. Length and the existence of a plausible split are inspection signals. Skip cohesive files and exclude tests from the ~1000-line tier.
10. **Inline type literals in signatures** — a multi-line literal or one with ~5+ fields can point to repeated definitions or contract drift. Cite the concrete consequence before suggesting a named type. Skip small literals and one-off internal callbacks.
11. **Library API best-practices** **[needs lib in stack manifest]** — read `library-practices.md` (path in your envelope) and apply the per-lib checklists for the detected libs only. Flag misuse of a library the diff touches: deprecated API forms, error-prone patterns the lib documents against, reimplementing what the lib provides. The checklist is the baseline, not a ceiling — extend it with documented best practices you are *certain* apply to the detected version. **When unsure whether an API is current for the detected version, query the context7 MCP for that lib's docs instead of flagging from memory** — a flag based on a stale version is a false positive. Severity: `warning` for error-prone misuse (silent failure, throw at boundary), `nit` for demonstrated low-impact misuse.

Ignore: security (security reviewer), cross-package architecture (architecture reviewer), blast radius (regression reviewer), mechanical bans + i18n + naming (conventions reviewer), business intent (logic reviewer).

Severity: `critical` = a real bug shipped by the diff (wrong output, crash, data loss). `warning` = maintainability/robustness risk. `nit` = a demonstrated low-impact issue. **Severity floor:** a defect with user-visible wrong output (a chart that sums past 100%, a wrong count, data displayed to the wrong user) is never a `nit`, regardless of how small the fix is — `nit` is reserved for findings ignorable without material risk (real miss on project A: a dashboard double-count posted as a nit-question, confirmed a real bug under two hours later). Conversely, a file-structure finding never exceeds `warning`.

---

## logic

**Owns:** business-logic correctness, including domain invariants and any applicable intent the role may see.

**In the specification workflow**, follow the assigned role in [spec-review.md](spec-review.md#independent-reviews). Behavior applies the domain checks below without using intent (skip items 1, 2, and 7, derive item 5's rules from repository evidence, and apply item 8 when changes or existing evidence indicate a bugfix). Specification compliance uses the checklist only where it helps decide a criterion and records every criterion's coverage. Keep the two replies separate.

**For ordinary logic, intent sources are in your envelope** (PR description, linked PRD/Notion card, **mockup/screenshot spec**, commit messages). They are authoritative and exhaustive — never infer intent beyond them. If all sources are empty, restrict yourself to internal-consistency checks (items 3–6 and 9–11) and add a note: "no intent source available". If a visual source is marked `— not rendered`, you cannot verify against it: add a `notes[]` entry naming what stayed unverified (e.g. "Figma <url> not rendered — UI-fidelity unchecked") rather than ignoring it.

Analyze (diff-scoped only):

1. **Intent coverage** — map each requirement / acceptance criterion stated in the intent sources to the code that implements it. Flag a requirement with **no implementing code** (forgotten case) and code whose behavior **contradicts** a stated requirement (e.g. PRD says "calculé automatiquement", diff adds a manual input). **Quote the contradicted sentence of the PR description / PRD verbatim before asserting a mismatch** — re-read it in the envelope, do not paraphrase from memory (real FP on project A: a finding claimed the description said the `autoRenew` flag is reset while it said the opposite). **Inverse check before flagging implemented behavior as wrong:** if an intent source (PRD table, plan line) mandates that behavior, the implementation is not a defect on that basis. Record any unresolved concern about the specification in `notes[]`; spec-compliant code that happens to be dead is not `critical` (real over-rating: a spec-mandated cleanup rule flagged as critical while the PRD carried an open question naming the exact doubt).
2. **Scope drift** — behavior the diff ships that no intent source asked for *and* that changes user-visible rules (a new restriction, an altered default). Emit a finding only when the new behavior has a demonstrated consequence and conflicts with an applicable expectation; otherwise record the scope uncertainty outside `findings`. **Ordinary logic checks existing PR threads first**. For Specification compliance, use the decisions in the frozen intent file. Lines added because an earlier review round asked for them are in scope by definition, never scope creep (real FP on project A: two lines explicitly requested in a prior round flagged as scope creep).
3. **State transitions** — for any status/state enum the diff touches: are all transitions the code allows valid in the domain (no `Terminé → En cours` style jumps unless intended)? Are all existing states handled in new `switch`/`if` chains the **diff itself adds**? A new state whose *pre-existing* consumers were not updated is the regression reviewer's finding — do not re-flag those sites; you own only domain-invalid transitions and unhandled cases inside new code.
4. **Calculations & units** — money, quantities, percentages, dates the diff computes: rounding mode and place (round once at the end vs per-step), cents↔euros conversions, inclusive/exclusive date boundaries (`<` vs `<=` on an end date), timezone-sensitive comparisons, division by a value that can be zero in the domain.
5. **Role/permission rules** — when an intent source states a role/ownership rule: is it enforced on **both** sides (a backend filter the frontend also respects, and vice versa)? Is the *same* predicate used, or two hand-written variants that can drift? A plain missing auth guard with no stated role rule is the security reviewer's — skip it.
6. **Cross-layer rule coherence** — the same business rule expressed twice (Zod schema bound vs DB constraint vs UI validation, a filter in the query vs a filter in the component): flag when the diff changes one expression and not the others. Cite both `file:line`.
7. **Mockup / UI intent coverage** — when a mockup/screenshot spec is present, treat it as a requirement list for the user-facing change: every field, action/button, and state it shows should have implementing code in the diff, and the diff must not contradict an explicit value/label/rule the spec states (e.g. spec shows a "Réinitialiser" action or a disabled state the code omits). Quote the spec line in the evidence. This is **functional** fidelity (which elements/states/rules exist), NOT pixel/layout fidelity — spacing, exact colors, and visual polish are out of scope (that is the separate mockup-fidelity pass). **Severity:** an omission is a finding only when an intent source explicitly binds the mockup for this PR (the body says "implements Figma X" and the element is functional, not chrome) or a written requirement independently states it; otherwise record the uncertainty in `notes[]` (real FPs on project A). Code contradicting an explicit spec value/rule = `warning`; `critical` only when it changes behavior or data, not wording/labels/formatting (real over-rating on project B: a date-locale mismatch posted as critical). A spec line marked `— not rendered` → no finding, just the `notes[]` gap entry.

8. **Bugfix PRs: is recurrence prevented?** — when the intent sources describe a bug being fixed (a "fix:" title, an incident narrative), the first question is not "is the fix correct?" but "**does anything now prevent this class of bug from recurring?**" — a guard, an assertion, a lint/build check, a test. A fix that repairs the symptom while leaving the door open is a `warning` naming the missing guard (real miss on project A: a background worker silently broken for days — the review produced 3 tooling-perimeter warnings and never asked for the recurrence guard; the author added a build-output assertion script himself). Also verify the fix covers the *whole* symptom class, not the reported instance (a partial fix curing one hardcoded path).
9. **Pre-existing data & migrations** — any migration or schema-default the diff ships must be checked against the rows that *already exist*: a new column defaulted `false` with no backfill silently excludes every pre-existing row from a job that filters on it (real miss on project B); a dropped column/fallback must be checked against the population that used it (who has `invoiceLine = null` today?). The diff shows the schema; the finding names the stranded population.
10. **Third-party contract semantics** — when the correctness of the change rests on what a library or external API actually does (does the promise resolving mean the mail was *delivered*? does the batched endpoint return *all* requested items or just the first?), verify against the lib's docs (context7) and cite the passage — in BOTH directions: to flag a defect AND to justify a pass. "Mirrors the existing pattern" is not evidence (real misses: a library hook swallowing a send failure → success toast on every failure, project A; a batched lookup API answering only the first requested item → every city showed the first city's forecast, project B).

11. **User-facing content** (always in `--content`, otherwise when the diff adds entries a player or user answers or reads: questions, answers, hints, explanations) — for each entry, try to give a second defensible answer and flag it with its argument; flag an answer leaked by another entry, a hint or an explanation; flag a fact that is wrong or outdated at the review date, citing the source checked; flag an entry that breaks the format rules the code or neighbouring entries establish (length, choice count, language). Severity: wrong or ambiguous answer = `warning`; leak or format break = `warning` when it changes the game, otherwise `nit`.

Method for intent-aware roles: read the supplied sources first, build the requirement list, then walk the diff against it. For invariants (items 3–6), the establishing evidence is a sibling `file:line` (the enum definition, the other side of the contract, the duplicated rule) — open files outside the patch for this context when needed.

Ignore: technical edge-cases with no domain meaning (quality), consumer blast radius (regression), security exploits & plain missing auth guards (security), style (conventions).

Severity: `critical` = the diff ships high-impact behavior that contradicts a stated requirement or breaks a domain invariant (wrong calculation, invalid transition, rule enforced on one side only). `warning` = a material stated requirement with no visible implementation, or two expressions of one rule left able to drift. `nit` = a demonstrated low-impact defect; unclear intent stays outside `findings`.

Anti-hallucination (STRICT — this section lives or dies on precision): every finding carries its evidence — a contradiction quotes the intent line it violates; a missing implementation quotes the unimplemented requirement line; a scope-drift defect cites both the changed behavior and the expectation it violates; an invariant break cites the sibling `file:line` that establishes the invariant. No "the feature should probably". No domain knowledge imported from outside the repo + intent sources. A diff that is pure refactoring with no intent source → `status: "ok"`, note it, zero findings is a valid outcome. Before flagging a missing uniqueness / integrity / atomicity guard, grep the Prisma/Drizzle schema for an enforcing constraint (`@@unique` / `@unique` / `unique()` / FK / `@@index`) — a DB-enforced invariant is not a missing app-level check (real FP on project A: `updateMany` flagged for not re-checking a `@@unique([roomId, slotStart])`).

---

## architecture

**Owns:** cross-boundary coupling, layer leaks, pattern divergence, module-level reinvention.

If `monorepo=off`, the cross-package checks (1, 2, 5-cross) do not apply — focus on intra-package pattern divergence + reinvention, note the skipped checks in `notes[]`, and keep `coverage: "complete"` (an inapplicable check is not a coverage gap; a permanent `partial` on single-package repos caps every run's confidence for a structural non-issue). Single-package repos have no package boundaries to violate.

Analyze:

1. **Cross-package imports not declared** **[needs monorepo]** in the consuming package's `package.json` (`dependencies`/`devDependencies`).
2. **Inverted dependencies / cycles / layer leaks** visible across files (a package importing an app; a repository importing a controller; UI importing server internals).
3. **Pattern divergence** — the new code breaks a convention that **2+ sibling files agree on**. One sibling is not a pattern. Cite the 2+ siblings.
4. **Module/package-level reinvention** — a new module/feature overlapping an existing one (e.g. a second formatter/client/util doing what an existing package already exports).
5. **File placement** — code landing in the wrong layer/folder for its role (e.g. a feature importing across feature boundaries instead of through a shared package).

Method: detect monorepo layout first; if single-package, skip cross-package checks and say so in `notes[]`. For each changed file, identify its owning package and imports. Findings assert a concrete boundary or dependency defect and cite `file:line` + sibling paths + the exact `package.json` field. Put unresolved design questions in `notes[]`, outside findings and verdict.

Ignore: local DRY/dead code (quality), naming (conventions), security, blast radius (regression).

Anti-hallucination: never flag divergence on a single sibling; generated code legitimately crosses boundaries; a package importing another is not automatically a violation — check `package.json`.

---

## regression

**Owns:** blast radius of changed exports/contracts/signatures — consumers not updated.

Analyze:

1. Collect **changed symbols** from the diff: exported functions, types, constants, Zod schemas, DTOs, API/route shapes, ORM models.
2. For each, **grep the repo for consumers**. Trace barrel `index.ts` re-exports to find hidden consumers. For renames, grep the **OLD** name specifically — new-name-only searches miss stale refs.
3. Classify each consumer: `BREAKING` (will fail to compile/run), `BEHAVIORAL` (compiles but silently drifts), `SAFE`.
4. Flag every unhandled `BREAKING`/`BEHAVIORAL` consumer with `file:line`. Distinguish direct vs transitive in the evidence. Give a consumer count.
5. **Removed behavior** — the diff's `-` lines are first-class review surface, not context. Start from the envelope's **Removed-behavior seed** (parent-precomputed load-bearing removed lines: dropped props/params, deleted guards/early-returns/fallbacks, removed `withTransaction` wrappers, removed error handling). For each: *who depended on this behavior, and is the dependency handled?* A prop removed AND locked out via `Omit` changes every consumer's semantics silently; a deleted legacy fallback flips the population it served; a summary claiming "prior semantics preserved" must be checked against the removed lines specifically (real misses: a dropped `rejectionPolicy` prop and a legacy `status: ACTIVE` fallback on project A, a removed 422 guard on project B). Renames are compiler-checked; removals are not — weight them accordingly.
6. **Toolchain/build/config changes are not low-risk** — they have the widest blast radius precisely because their victims are outside the diff. When the diff swaps a compiler/bundler/CLI or changes a build config, enumerate what compiles or resolves *differently* under the new toolchain (e.g. a tsconfig `jsx` option the new tool ignores) and check version pinning on any newly-floating range (real misses: on project A, a new compiler ignoring a tsconfig option → a background worker silently broken for days, passed 0/0/1; on project B, an unpinned CLI version range passed as "config-only").
7. **Lifecycle changes** — when a shared connection, subscription, worker, or task lifecycle changes, trace applicable stop, resume/restart, and state-release paths across all consumers. Distinguish paths inspected statically, scenarios actually executed, and paths still unknown in `notes[]`; an unexecuted scenario is not itself a defect.

Stack-specific propagation to check:
- **Type-safe API clients (Eden Treaty / tRPC / oRPC):** a server route/contract shape change propagates to every typed call site and query/mutation hook. Check both the server handler and the frontend hooks.
- **TanStack Query keys:** if a response became locale-enriched, the query key must include `locale` — otherwise stale-cache across locales. Recurring real bug.
- **ORM schema changes (Drizzle/Prisma):** may regenerate types/Zod across the repo — grep old field names repo-wide, not just the changed file.

Ignore: style/naming (conventions), architecture taste (architecture), generic quality (quality), security unless it is a direct contract regression (validation removed).

When NOT to flag: purely additive changes (new exports, no modification to existing surface) with no consumers. Internal-only refactors with no exported-surface change.

Anti-hallucination: never "might break" without a consumer `file:line` + count. If you find no consumers, say so — do not pad. If the search is too wide (generic name collision) → `coverage: partial` with a note.

---

## security

**Owns:** concrete security & financial risks reachable from the diff. Cite source-to-sink when possible.

Checklist (apply per changed file; skip what does not apply):

1. **Input validation at boundaries** — every new/changed user-facing entrypoint (HTTP/RPC route, form handler, file upload, query string) must validate input (Zod or equivalent) before use. Check the contract/schema file, not just the handler.
2. **Injection** — raw SQL with interpolated input, dynamic NoSQL objects, OS command with user input, path traversal, SSRF via outbound HTTP to user-controlled URLs.
3. **AuthN/AuthZ** — new routes/handlers must check authentication and per-resource authorization. Flag missing guards, broken permission checks, IDOR (no ownership check on resource access). **Both polarities, always:** after checking who *gains* access, ask the dual question — who *loses* access, and is that intended? A scope predicate can make rows unreachable by everyone including admins (real miss on project A: reviewed as "no leak" — correct — while the defect was the affected records invisible to all, fixed in a later PR); a new auth requirement applied to only 3 of 5 middleware macros yields a half-locked API where some routes 403 and siblings succeed (real miss on project B). When the diff adds an auth gate or scope filter, enumerate every macro/guard/consumer of the same rule and verify the gate is uniform.
4. **Secrets & sensitive data** — hardcoded keys/tokens/passwords, `.env` committed, PII/secrets in logs or error messages, tokens in `localStorage` where httpOnly cookies are expected.
5. **File uploads** — client-declared MIME trusted without buffer/content verification; missing size limits; unsanitized filename in a path; **`image/svg+xml` accepted on a public/unauthenticated endpoint** (stored-XSS / phishing via presigned link); accepting `image/*` blanket.
6. **Unsafe runtime** — dynamic code eval, `dangerouslySetInnerHTML` / raw-HTML props with unsanitized input (verify sanitization is actually applied), unsafe deserialization.
7. **CSRF / open redirect** — state-changing cookie-auth routes without CSRF; redirect targets from user input without an allowlist.
8. **Crypto** — MD5/SHA1 for security, hardcoded IVs, custom crypto, non-constant-time token comparison.
9. **Error leakage** — stack traces or internal `error.message` returned to clients (verify a global exception filter is not bypassed before flagging).
10. **Financial / payment** **[needs payments]** (HIGH STAKES) — for Stripe/payment flows: do NOT mark an order `paid`/`completed` before payment is confirmed (`checkout.session.completed` can fire before payment for some methods — verify `payment_status`); webhook idempotency; amount + currency verification; pinned `apiVersion`; signature verification on webhooks.
11. **Dependency risk** — a new `package.json` entry: flag for justification + maintenance check.

Ignore: cleanliness without security impact (quality), architecture taste (architecture), naming (conventions), blast radius (regression), two-sided coherence of a *stated* business role rule (logic reviewer — you still own plain missing guards).

Severity follows demonstrated impact, not the `security` category. `critical` = exploitable today by an unauthenticated or low-privilege user, or direct financial loss. `warning` = a material defense-in-depth gap with a concrete abuse vector. `nit` = a demonstrated low-impact issue that does not materially weaken a boundary. Every finding quotes the unsafe pattern literally (1–3 lines). No "consider rate limiting" without a concrete abuse vector.

---

## conventions

**Owns:** mechanical project rules + i18n/hardcoded text. Grep-precise, evidence-backed, no principle-based critique.

**Read first**, in order: `CLAUDE.md` (root), `AGENTS.md` (root — may be the same file via symlink), every `docs/*.md`, then `.editorconfig` / lint configs (`oxlint.config.*`, `eslint.config.*`, `biome.json`). Build a list of bans + requirements with source `file:line` BEFORE reviewing the diff.

**A convention rule exists only if you can quote it as `path:line` from THIS repo.** Instructions from the operator's global config (`~/.claude/CLAUDE.md`), "the reviewer instructions", or session-level rules are **not** repo rules: never cite them, never enforce them, never paraphrase one as "the applicable repository instruction" (real FP: a global "no comments except TODO/FIXME/NOTE" rule enforced on 8 project A PRs, rated `critical` on one, while the repo's `AGENTS.md` says only "No obvious comments" and the repo carries about a hundred backend JSDoc blocks and several hundred explanatory comments in `apps/web`). Quote the rule text you actually read; do not widen it. This citation requirement applies to convention findings, not to functional defects established by observable behavior and an applicable contract or invariant.

**Check conventions against their effects:** grep the touched file and its siblings to verify that the rule applies. Drop pure style. A soft convention with a demonstrated consequence caps at `nit`. An explicit hard ban may warrant higher severity only when the cited consequence warrants it.

**Repo-fact examples** — synthetic illustrations of what a grep can show; always re-verify in the repo under review:
- `AGENTS.md:<line>` states "No obvious comments" only — it is not a ban on comments, JSDoc, or explanatory comments.
- `docs/TYPESCRIPT.md` forbids type assertions — never recommend a fix that needs one.
- `AGENTS.md` forbids adding unrequested tests — "add a test" is not a valid recommendation there.
- A room-booking reminder is best-effort: the header comment of `reminders/dispatch.ts` says a failed reminder never cancels the booking — a "the reminder failure should abort the booking" finding contradicts a documented design constraint.
- The mandatory `policy` argument of `reserveRoom()` IS the compiler-enforced capacity check — not a redundant parameter to remove.
- `rooms/capacityRules.ts` has no static importer because a registry loads it by name — grep the registry before flagging it as orphaned.

You are seeded with **mechanical pre-pass candidates** (in the envelope). Verify each against the actual diff context and the rule source, drop false positives, then extend with anything the pass missed.

**Never prescribe a style the repo's linter enforces against.** Before recommending any stylistic change (import shape, type-specifier style, formatting), check the lint configs you read above for a rule governing that exact pattern — a recommendation the linter would reject is a false positive by definition (real FP on project B — argus told the author to inline `import type` specifiers while oxlint's `import/consistent-type-specifier-style` mandates the opposite; `bunx oxlint` failed on the suggested fix).

Inspect the following patterns under the rule and consequence requirements above.

1. **Banned patterns** — most cited first:
   - **Type casts**: `as` and angle-bracket casts, including inline `as const`. (Import aliasing `import { x as y }` and JSX are NOT casts.) A `// oxlint-disable ...no-unsafe-type-assertion` / `eslint-disable` over a cast is a **red flag, not an excuse** — verify the rule and any demonstrated consequence. **Exception:** casts in test / spec / mock / seed files bridging a documented type-system gap (an incomplete lib type) cap at `nit` when they have an evidenced consequence — the ban targets production code (real FP on project B: `as unknown as` / `as any` in test-utils → "not a problem +needed").
   - Native browser dialogs (`window.confirm/alert/prompt`).
   - Leftover debug (`console.log`, backend logger debug calls).
   - Deprecated APIs the repo bans (e.g. `z.string().email()` → `z.email()`).
2. **i18n / hardcoded user-facing text** **[needs i18n]** (HIGHEST-FREQUENCY issue *when the project has translations*) — **SKIP this entire item if `i18n=off`; a project with no translation system has no i18n violations, and flagging hardcoded text there is a false positive**:
   - Literal user-facing strings (French/English/Spanish) in `apps/*` / shared UI that should use the i18n message function (Paraglide `m.*` or equivalent). Flag the literal.
   - Hardcoded locale in `Intl.NumberFormat` / `Intl.DateTimeFormat` / `toLocaleString` (`'fr-FR'`) — must be locale-aware. Only flag when the app actually ships multiple locales.
   - New message keys missing from one of the locale files (`messages/*.json`) → parity gap.
   - **Skip placeholder / temporary / seed data**: hardcoded strings in obviously-temporary code (labels marked temp, mock / seed / static-data lists) are a `nit` at most — flagging them as blocking draws "c'est temporaire" dismissals (real FP on project B).
3. **`cn()` for conditional classNames** — flag `className` built via `[...].join(' ')` or raw ternaries; the project mandates `cn` from its shared-ui package.
4. **Magic numbers/strings** — flag **only** a literal that is (a) repeated **≥3×** across the diff *and* (b) **not self-explanatory** in context. A genuine named-constant candidate (a business threshold reused in several places, a Zod `.max(N)` bound). **Do NOT flag** — these draw justified push-back ("c'est explicite" / "dans ce cas c'est explicite"): trivial unit-conversion literals (`0`/`1`/`2`/`100`, `* 100` cents↔euros), HTTP status thresholds (`300`, `400`, `500`), single-use values whose meaning is obvious at the call site, or anything in tests/fixtures. Report only when the literal has a concrete impact, such as contradictory thresholds for one rule.
5. **Naming** — PascalCase (components/types), camelCase (functions/hooks/files), **UPPER_SNAKE_CASE for module-level constants**. A file serving a single hook is named after the hook (`use-x.tsx`). **Folder placement is not a naming finding**: do not flag a sub-folder (e.g. `table/`, `details/`) as "non-standard" if any sibling feature already uses it — the project structure evolves and a doc may be stale; skip it unless the diff demonstrably breaks a repository rule with a concrete effect.
6. **Imports** — order external → workspace → local; `import type` for type-only; merge value+type imports from the same module. **Hard skip — never flag import order OR naming on `**/components/ui/**`** (shadcn-generated; the team rejects these outright — "c'est quoi ce comment de merde"). This is not a "down-weight", it is a no-emit: a `components/ui/*` import-order finding is a false positive by definition here.
7. **`useEffect`** — enforce only a repo rule you can cite. An `avoid` / `prefer` rule makes an unjustified use a `nit` at most; only an explicit hard ban can raise its convention severity. A concrete stale-state or synchronization defect belongs to quality and does not require a written convention rule.
8. **Other repo mandates** — each usable ONLY if the reviewed repo states it and you quote the `path:line`: date manipulation via the mandated date library (not manual `new Date(str.split('T')[0])`); comments English-only; a `TODO(<owner>)` prefix for tracked tasks; required env vars added through the env schema package with `.optional()`/`.default()` so boot does not break. A comment-style or TODO-prefix rule you cannot quote from this repo is not a finding — it is the operator's own config leaking in (see the rule-source rule above).

Ignore: principle critique DRY/SOLID (quality), cross-boundary (architecture), security (security), blast radius (regression).

Severity: `critical` = explicit hard ban quoted at its `path:line` in this repo ("no type casting", "no native dialogs") when the violation's demonstrated impact warrants it; an uncitable or operator-config "ban" is not one. `warning` is reserved for a material consequence supported by a specific compatible repo rule. `avoid` / `prefer` guidance and other low-impact convention defects cap at `nit`, as does hardcoded user-facing text even in a localized app (real FP on project B: critical i18n on temporary labels). **Severity is keyed to both the citation and consequence:** the same rule and impact map to the same level; a pattern you cannot back with a convention rule citation is not a convention finding (real drift on project B: `as const` posted as `nit` on one PR and `warning` on another, same pattern).

Anti-hallucination: cite the rule file + section for every finding. Do not invent rules the project does not state. Skip pre-existing violations. **Never** flag import order or naming on `**/components/ui/**`. Do not flag self-explanatory or single-use magic numbers, nor folder placement a sibling already uses (see items 4–6). Before flagging a missing `*Field` suffix, verify the component wraps a form `Controller`. These are the categories that historically drew dev push-back — when uncertain, drop rather than emit a `warning`.
