# Notice

`SKILL.md` in this folder is adapted from the `code-simplifier` agent published by Anthropic in the
public repository [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official),
file `plugins/code-simplifier/agents/code-simplifier.md`, under the Apache License 2.0. The full licence
text, as shipped upstream, is in `LICENSE` next to this file. The upstream plugin ships no `NOTICE` file.

This file was modified. The agent prompt was turned into a skill with numbered steps (scope, standards,
refine, anti-churn bar, verify); project-specific style rules were replaced by reading the target
project's own conventions, and an anti-churn rule and a typecheck/lint verification step were added.

The Apache License 2.0 applies to this folder only; the rest of the repository keeps its own licence.
