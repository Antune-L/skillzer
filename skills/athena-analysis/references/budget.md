# Models and budget

## Models

Use **Luna for Codex exploration** and **Sonnet for Claude exploration**, choosing the newest
available version in that family, with reasoning effort **high or above** passed explicitly on
every explorer call. Prefer a fast execution/service setting when supported; speed and reasoning
depth are different options. Models used earlier in the conversation do not change these
defaults. Keep Sol (Codex) or Opus (Claude) for solution analysts and adversarial reviewers. Escalate
a difficult ownership or contract question to a stronger available model; each escalation counts
as a budgeted call. Use a general-purpose agent capable of reading complete non-sensitive source files.

A model or effort named by the user ("opus med", "sol high") overrides the role default for the
roles it targets (analysts and reviewers unless exploration is named; a model named for
"subagents" in general covers every role; explorers never go below high effort): pass it through
the tool's effort/reasoning parameter on every call, and say so when the tool has no such
parameter. Every subagent prompt forbids spawning further subagents; nested spawns escape the budget.

When the `t3-code` MCP is present, call `orchestrator_capabilities` once and select actual model
IDs from its live catalog, including custom models. Prefer native subagent tools for same-provider
work when they support the selected model; otherwise use `delegate_task`, including cross-provider
work. Without T3, inspect the native tool's supported models. Never invent model IDs or options.
If the preferred model is unavailable, choose an available equivalent and report the substitution.
If delegation is unavailable, report the missing independent validation rather than inventing it.

## Allocation

Respect the platform's concurrent limit. The final spare slot is reserved for re-review; other
spare slots can fund targeted exploration. The size table gives initial allocations: reduce or
combine noncritical lenses when more discovery is needed, while retaining the minimum
analysts/reviewer. At nine allocated calls, no new exploration task can consume the reserved tenth
call. A deep run may therefore report a gap without attempting it twice. When code and UX/data
both need depth, combine a lens to retain the reserved review call. At the limit, report the
unresolved claim and its consequence instead of declaring coverage complete.
