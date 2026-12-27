# Skillzer

Collection of reusable Markdown instructions for Codex, [Claude Code](https://code.claude.com/docs/en/skills), and other assistants that support `SKILL.md` skills. Individual skills may depend on tools or commands that differ between assistants.

## Structure

```
skillzer/
├── skills/             # Reusable SKILL.md instructions for compatible assistants
├── agents/             # Claude Code agent definitions (.claude/agents)
├── codex-agents/       # The same agents as Codex role files (~/.codex/agents)
├── scheduled-tasks/    # Claude Code scheduled task definitions
├── example/            # Ready-to-copy CLAUDE.md template + docs/ structure
├── AGENTS.md           # Shared guide: writing effective agent instructions
└── CLAUDE.md           # Claude Code guide: writing an effective CLAUDE.md
```

## Writing good AGENTS.md and CLAUDE.md

The root [`AGENTS.md`](./AGENTS.md) is a short guide to instructions shared across coding agents. The root [`CLAUDE.md`](./CLAUDE.md) explains how to write Claude-specific project guidance and imports the shared guide with `@AGENTS.md`. The [`example/`](./example/) directory contains a ready-to-copy CLAUDE.md template and `docs/` structure for a typical TypeScript/React/Node.js project.

[Claude Code](https://code.claude.com/docs/en/memory#agentsmd) v2.1.277 or later can read AGENTS.md directly when no applicable CLAUDE.md or CLAUDE.local.md is present. When both exist, Claude normally reads CLAUDE.md; add `@AGENTS.md` outside a code fence in that file to include the shared instructions. The import also works in sessions where direct AGENTS.md support is unavailable.

## Skills at a glance

| Skill | What it does |
| --- | --- |
| `apelles-ui-polish` | Designs and polishes screens, components and animations. |
| `argus-review` | Reviews a PR with parallel reviewers and returns a ranked verdict. |
| `ariadne-verification` | Gives agents a script and a feature map to run the real app and prove a change. |
| `asclepios-bugfix` | Takes one bug from a validated root cause to a draft PR in a worktree. |
| `athena-analysis` | Analyzes a ticket or spec and recommends a solution before coding. |
| `audit-agents-skills` | Scores skills and agents against best practices. |
| `coding-convention` | Applies naming, placement and React conventions. |
| `daedalus-setup-worktree` | Makes a git worktree runnable in isolation, with its own ports. |
| `heavy-check` | Runs typechecks, test suites and builds one at a time per machine. |
| `hephaestus-correct` | Turns a repeated agent mistake into a lint rule, type or architecture change. |
| `hermes-feature` | Builds one feature with design before code, reuse first and a fixed finish order. |
| `minos-pr-feedback` | Triages PR review comments, fixes the relevant ones and resolves threads. |
| `mnemosyne-recall` | Rebuilds context from past sessions and finds repeated corrections. |
| `mockup-fidelity-review` | Compares a rendered screen with its mockup. |
| `oppenheimer-security-review` | Audits the security of a whole repository, once or on a schedule, and turns the findings you pick into issues. |
| `prd` | Writes a PRD as JSON and renders it to HTML. |
| `quick-mockup` | Mocks up a described feature as three or more HTML options to choose from before coding. |
| `regression-check` | Finds the consumers of changed code and flags breakage. |
| `simplifier` | Simplifies recently modified code without changing its behavior. |
| `talos-autopilot` | Runs agents unattended under a contract and merges only proven, reversible changes. |
| `ts-search-first` | Searches for existing code before writing a new function or type. |

## Installation

### Via the `skills` CLI

Install a skill using [skills](https://github.com/vercel-labs/skills). Choose your assistant when the CLI prompts for a target:

```bash
npx skills add Antune-L/skillzer/skills/<skill-name>
```

Available skills:

```bash
npx skills add Antune-L/skillzer/skills/apelles-ui-polish
npx skills add Antune-L/skillzer/skills/ariadne-verification
npx skills add Antune-L/skillzer/skills/argus-review
npx skills add Antune-L/skillzer/skills/asclepios-bugfix
npx skills add Antune-L/skillzer/skills/athena-analysis
npx skills add Antune-L/skillzer/skills/audit-agents-skills
npx skills add Antune-L/skillzer/skills/coding-convention
npx skills add Antune-L/skillzer/skills/daedalus-setup-worktree
npx skills add Antune-L/skillzer/skills/heavy-check
npx skills add Antune-L/skillzer/skills/hephaestus-correct
npx skills add Antune-L/skillzer/skills/hermes-feature
npx skills add Antune-L/skillzer/skills/minos-pr-feedback
npx skills add Antune-L/skillzer/skills/mnemosyne-recall
npx skills add Antune-L/skillzer/skills/mockup-fidelity-review
npx skills add Antune-L/skillzer/skills/oppenheimer-security-review
npx skills add Antune-L/skillzer/skills/prd
npx skills add Antune-L/skillzer/skills/quick-mockup
npx skills add Antune-L/skillzer/skills/regression-check
npx skills add Antune-L/skillzer/skills/simplifier
npx skills add Antune-L/skillzer/skills/talos-autopilot
npx skills add Antune-L/skillzer/skills/ts-search-first
```

### Manual

Copy a skill directory, including its `SKILL.md` and supporting files, to the location your assistant reads. [Codex](https://learn.chatgpt.com/docs/build-skills) reads personal skills from `~/.agents/skills/` and repository skills from `.agents/skills/`. [Claude Code](https://code.claude.com/docs/en/skills) reads personal skills from `~/.claude/skills/` and repository skills from `.claude/skills/`. Check the documentation for other assistants before choosing a destination.

The `agents/`, `scheduled-tasks/`, and `CLAUDE.md` examples use Claude Code conventions; they are not portable skill definitions.

For Codex, `codex-agents/` holds the two agents as role files: copy them to `~/.codex/agents/`. Each file carries the same instructions as `agents/<name>.md`; change both together.

## Creating your own skills

The skills in this repo are meant to be forked and adapted. The more a skill is specific to your project's stack and patterns, the more powerful it becomes. For example, a generic "pagination" skill is useful — but one that describes exactly how your TanStack Table talks to your backend (query params, API response shape, filters, Prisma query) turns a 30-minute task into a 2-minute prompt.

**Always audit new or modified skills** with the `audit-agents-skills` skill before committing.

See [`CLAUDE.md`](./CLAUDE.md) for more on writing effective skills and project configuration.

## References

- **ariadne-verification**, **hephaestus-correct**, **talos-autopilot** and **mnemosyne-recall** adapt patterns from Lauren Tan's [Pstack](https://github.com/cursor/plugins/tree/main/pstack) (`create-verification-skill`, `maintain-verification-skill`, `correct`, the autopilot playbooks and overnight guide, `recall`), with merge-gate ideas from [TStack](https://github.com/t3dotgg/tstack) `full-send` and `sol-loop`. Pstack is MIT licensed, Copyright (c) 2026 Lauren Tan; these skills are rewritten, not copied.
- **oppenheimer-security-review** drives Cloudflare's [security-audit](https://github.com/cloudflare/security-audit-skill) skill, which you install separately, and adds the [OWASP ASVS 5.0.0](https://github.com/OWASP/ASVS) list, a review of data reliability, a check of each quoted line, a last reading of every row and the issues. Its [`setup.md`](./skills/oppenheimer-security-review/references/setup.md) gives the install commands.
- **prd** was enhanced by [Westerbay](https://github.com/Westerbay). Thank you for the contribution!
- **audit-agents-skills** is built on top of [claude-code-ultimate-guide](https://github.com/FlorianBruniaux/claude-code-ultimate-guide) combined with best practices shared by [an Anthropic engineer](https://x.com/trq212/status/2033949937936085378), summarized in our own words in `SKILLS-BEST-PRACTICES.md`.
- **simplifier** is adapted from Anthropic's `code-simplifier` agent in [claude-plugins-official](https://github.com/anthropics/claude-plugins-official). That folder alone is under the Apache License 2.0; see its `LICENSE` and `NOTICE.md`.
- **architecture-reviewer** is adapted from a [claude-code-ultimate-guide](https://github.com/FlorianBruniaux/claude-code-ultimate-guide) template (`examples/agents/`).

## Other recommended skills

Skills we use but that aren't included in this repo — install them separately:

- **autofix-pr** (Claude official) — automatically fixes common issues in pull requests. Run it before merging.
- **systematic-debugging** (Claude official) — structured root cause analysis with defense-in-depth strategies. Use when a bug resists the first fix attempt.
- **[grill-me](https://github.com/mattpocock/skills/tree/main/skills/productivity/grill-me)** (Matt Pocock) — grills you with questions to test your understanding of a topic. Great for learning and interview prep.
- **[socratic-tutor](https://github.com/janestreet/agent_skills/blob/master/socratic-tutor/SKILL.md)** (Jane Street) — teaches a topic to mastery with Socratic questions: a diagnostic, a skill map with levels 0–5, spaced review and a final assessment. Use it when you want to learn something, not for a one-off "explain X".
- **[remotion](https://www.remotion.dev/docs/ai/skills)** (Remotion official) — best practices for creating videos programmatically with React, so a coding agent can build and render videos.
- **[security-audit](https://github.com/cloudflare/security-audit-skill)** (Cloudflare) — reviews a change for security issues or audits a whole codebase.

## Tips to Supercharge Your Coding Agent Workflow

- **Save tokens with RTK** — a Rust-based CLI proxy that cuts 60-90% of token usage on dev operations: [rtk-ai/rtk](https://github.com/rtk-ai/rtk)
- **Use git worktrees for parallel work** — supported by [Claude Code](https://code.claude.com/docs/en/sub-agents) (`isolation: "worktree"` on agents) and [Codex](https://learn.chatgpt.com/docs/environments/git-worktrees), or use [Worktrunk](https://worktrunk.dev/config/) for a managed setup
- **Multitask with CMUX** — a multiplexer designed for Claude Code, run multiple agents side by side: [cmux.com](https://cmux.com/fr)
- **Get notified when Claude finishes** — set up a [hook](https://docs.anthropic.com/en/docs/claude-code/hooks) on task completion, or use CMUX which has notifications built-in
- **Leverage MCP servers** — extend Claude Code with Model Context Protocol servers:
  - [Context7](https://context7.com/) — fetch up-to-date library/framework documentation on the fly
  - [Playwright MCP](https://github.com/microsoft/playwright-mcp) — browser automation for live testing and debugging
  - [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) — interact with Chrome DevTools directly from Claude
