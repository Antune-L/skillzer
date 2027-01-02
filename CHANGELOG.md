# Changelog

## [1.6.0](https://github.com/Antune-L/skillzer/compare/v1.5.2...v1.6.0) (2027-01-02)


### New

* **skills:** heavy-check limits the browsers open on the machine, hermes and jalon share one tester brief ([7b64dc4](https://github.com/Antune-L/skillzer/commit/7b64dc4d58eade98914388f3a9f328ea4094bc59))
* **skills:** hermes gains a bazooka mode (Neon implements, Opus reviews, Astra reads last), silent wake-ups and phone orientation checks; quick-mockup takes rules and scoring from the code ([f331b67](https://github.com/Antune-L/skillzer/commit/f331b673e95297524f3f4c6cf6a87bc9aba80f33))


### Fixes

* **skills:** hermes creates and removes worktrees outside the Claude Code sandbox, installs with a writable cache and pushes without -u ([e2a5443](https://github.com/Antune-L/skillzer/commit/e2a5443e954756875d03bb6d4d5f3bd12b7fc4f5))

## [1.5.2](https://github.com/Antune-L/skillzer/compare/v1.5.1...v1.5.2) (2026-12-30)


### Fixes

* **skills:** athena shows its scope before agents and keeps the chat short, argus gains a content depth, hermes asks about pushing to main up front, quick-mockup checks over http at 1366 ([a9b8950](https://github.com/Antune-L/skillzer/commit/a9b89500c62c4ab17f479190cc23b32965af642e))
* **skills:** hermes creates worktrees in .claude/worktrees, usable without approval and by Codex and Antigravity workers ([0e386a6](https://github.com/Antune-L/skillzer/commit/0e386a6afb85beeee579a5f0b23932cad6d0dbd9))

## [1.5.1](https://github.com/Antune-L/skillzer/compare/v1.5.0...v1.5.1) (2026-12-29)


### Fixes

* **skills:** hermes creates worktrees without tracking and installs dependencies in each one ([70f5ac7](https://github.com/Antune-L/skillzer/commit/70f5ac7bcbe5cb814ef5ae2ad93356a621e0615b))

## [1.5.0](https://github.com/Antune-L/skillzer/compare/v1.4.0...v1.5.0) (2026-12-28)


### New

* **skills:** apelles and quick-mockup set a direction first, tie colours to content and keep controls in place ([ac3f792](https://github.com/Antune-L/skillzer/commit/ac3f792231973d872a97663af077c9fd30b92d74))
* **skills:** apelles and quick-mockup use the space of 1080p and 1440p screens ([3e9bd9e](https://github.com/Antune-L/skillzer/commit/3e9bd9ef04800f7b273be2ba8e4f8323e04d58d3))


### Changes

* **skills:** split apelles by moment of use, move direction work and checks to references ([71ce5c0](https://github.com/Antune-L/skillzer/commit/71ce5c040a75e3ea7b69f07dd884e5bb3e467057))

## [1.4.0](https://github.com/Antune-L/skillzer/compare/v1.3.0...v1.4.0) (2026-12-27)


### New

* **skills:** add quick-mockup and hand HTML mockup options over from apelles ([0eeec39](https://github.com/Antune-L/skillzer/commit/0eeec393be1a28fa47e722b71532dd08eb87d325))


### Changes

* **skills:** remove minos-pr-feedback and asclepios-bugfix ([ea08b6a](https://github.com/Antune-L/skillzer/commit/ea08b6a1f58a06fb3575533492b8c03e1e935170))

## [1.3.0](https://github.com/Antune-L/skillzer/compare/v1.2.0...v1.3.0) (2026-12-25)


### New

* **skills:** add oppenheimer-security-review ([#24](https://github.com/Antune-L/skillzer/issues/24)) ([17e5626](https://github.com/Antune-L/skillzer/commit/17e56269dadea2166612f980367fd1c2dcba3210))
* **skills:** heavy-check runs typechecks, tests and builds one at a time per machine ([#19](https://github.com/Antune-L/skillzer/issues/19)) ([d09ce89](https://github.com/Antune-L/skillzer/commit/d09ce897c534357982163d6cf11d6498404f5071))

## [1.2.0](https://github.com/Antune-L/skillzer/compare/v1.1.2...v1.2.0) (2026-12-15)


### New

* **argus:** separate behavior and specification reviews and filter unsupported findings ([a02b9d2](https://github.com/Antune-L/skillzer/commit/a02b9d2643157457139ad92a93aab70e6e6ab96c))


### Fixes

* **skills:** ask before publishing in minos, only clean what a run created, share a post-merge closing step ([#8](https://github.com/Antune-L/skillzer/issues/8)) ([824968d](https://github.com/Antune-L/skillzer/commit/824968d7aac2aa38aaa8adaf1228af922bb44e78))

## [1.1.2](https://github.com/Antune-L/skillzer/compare/v1.1.1...v1.1.2) (2026-12-10)


### Fixes

* **skills:** athena requires unattended prompts to be self-contained ([2a134c6](https://github.com/Antune-L/skillzer/commit/2a134c690d0a3c0e8be4109c1954003c01b08972))
* **skills:** athena restores model and report details lost in trim, moves gotchas into steps ([f070ddb](https://github.com/Antune-L/skillzer/commit/f070ddb42b19c0e2464a3efc683d5c9f7311a41f))
* **skills:** daedalus port check also probes with nc when lsof misses docker-proxy ports; note details layout in prd renderer ([78f130a](https://github.com/Antune-L/skillzer/commit/78f130a0a8bf390e8877e545e3f37e889e5d9a18))


### Changes

* **skills:** move behavior gotchas into steps, drop duplicates (apelles, argus, ariadne, asclepios) ([e5362ec](https://github.com/Antune-L/skillzer/commit/e5362ec2ccf16ec42f633fbfaaa450f9cd6ca6f6))
* **skills:** move behavior gotchas into steps, drop duplicates (daedalus, hephaestus, minos, mnemosyne) ([9f7a469](https://github.com/Antune-L/skillzer/commit/9f7a4697aeb38187eeccb96a6588b66de7718c65))
* **skills:** move behavior gotchas into steps, drop duplicates (mockup, prd, regression, talos, ts-search-first) ([ed71131](https://github.com/Antune-L/skillzer/commit/ed71131c0eb4c25afddd8ee940a7e789ceba71f8))
* **skills:** trim athena-analysis under 200 lines by moving models, budget and report rules to references ([3acb828](https://github.com/Antune-L/skillzer/commit/3acb828495715447ea6f0f7390d31c3d4066f0cc))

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
