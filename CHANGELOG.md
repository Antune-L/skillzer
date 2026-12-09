# Changelog

## [1.1.1](https://github.com/Antune-L/skillzer/compare/v1.1.0...v1.1.1) (2026-12-09)


### Fixes

* **skills:** ask where unattended deliverables run, cut apelles screenshot reads, add fonts.check gotcha ([556f8df](https://github.com/Antune-L/skillzer/commit/556f8df0023dbcb4fc974fcfd27efa625dfa430d))
* **skills:** trim apelles guardrails and close gaps seen in Dec 7 sessions ([a430093](https://github.com/Antune-L/skillzer/commit/a430093b8ef88a2526b639b5b8ca7d9efedaf851))

## [1.1.0](https://github.com/Antune-L/skillzer/compare/v1.0.0...v1.1.0) (2026-12-07)

### Changes
- `apelles-ui-polish` gets art-direction guardrails: no gradient text, glows or sparkles, variants after a rejection, and an audit after each visual change.

## [1.0.0](https://github.com/Antune-L/skillzer/compare/v0.7.0...v1.0.0) (2026-12-05)

### Highlights
- Install the whole repo as a single plugin, in Claude Code or in Codex.

### New
- `hermes-feature`: builds one feature with design before code and the smallest change that meets the goal.
- The `architecture-reviewer` and `regression-checker` agents, also shipped as Codex role files.

### Fixes
- `asclepios-bugfix` starts from the up-to-date default branch and no longer depends on Claude-only features.
- `argus-review` approves a PR only with zero findings and only once every file was read.

## [0.7.0](https://github.com/Antune-L/skillzer/compare/v0.6.0...v0.7.0) (2026-12-04)

### New
- `mockup-fidelity-review`: compares a rendered screen with its mockup.
- `ariadne-verification`, `hephaestus-correct`, `talos-autopilot`, `mnemosyne-recall`: verify a change in the real app, turn a repeated mistake into a rule, run agents unattended, rebuild context from past sessions.
- `asclepios-bugfix`, `daedalus-setup-worktree`, `simplifier`.

### Changes
- Skills merged with their installed copies; examples are now fictional.
- A summary table of the skills in the README.

## [0.6.0](https://github.com/Antune-L/skillzer/compare/v0.5.0...v0.6.0) (2026-11-18)

### New
- `athena-analysis`: analyzes a ticket or spec and recommends a solution before coding.
- `apelles-ui-polish`: UX and motion design guidance for product screens.

## [0.5.0](https://github.com/Antune-L/skillzer/compare/v0.4.0...v0.5.0) (2026-09-27)

### Changes
- `prd` writes the PRD as JSON and renders it to HTML (schema v2), with contributions from Westerbay.
- README explains assistant compatibility, the shared AGENTS.md and Codex worktrees.

### Removed
- `branch-summary`, `plan-review` and `smart-explore`.

## [0.4.0](https://github.com/Antune-L/skillzer/compare/v0.3.0...v0.4.0) (2026-07-07)

### New
- `minos-pr-feedback`: triages PR review comments, fixes the relevant ones and resolves the threads.

### Fixes
- `minos-pr-feedback` replies on every triaged thread.
- `argus-review`, `prd`, `regression-check` and `coding-convention` synced with their latest local versions.

## [0.3.0](https://github.com/Antune-L/skillzer/compare/v0.2.0...v0.3.0) (2026-06-09)

### New
- `argus-review`: reviews a PR with parallel reviewers and returns a ranked verdict; `--post` also posts nits inline.

### Removed
- `pr-review-orchestrator` (replaced by `argus-review`) and `frontend-chrome-debug`.

## [0.2.0](https://github.com/Antune-L/skillzer/compare/v0.1.0...v0.2.0) (2026-04-10)

### Changes
- `code-review` reworked; `code-principles-review` folded into it.
- New `pr-review-orchestrator` to review a PR with several reviewers.
- Recommended resources: `autofix-pr` and the Playwright MCP.

## [0.1.0](https://github.com/Antune-L/skillzer/releases/tag/v0.1.0) (2026-04-04)

### New
- First skills: `audit-agents-skills`, `code-review`, `coding-convention`, `prd`, `regression-check`, `ts-search-first`, and a few others removed since.
- Install instructions with the `skills` CLI, and a list of external resources.
