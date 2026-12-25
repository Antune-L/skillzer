# Start reviewers outside Claude Code

Step 3 of `SKILL.md`, with the same `SKILL`, `CF`, `RUN` and `WORK`. Cloudflare's runner starts one process per prompt, takes away the rights that a reviewer must not have, and saves the replies. Never use a native subagent of these tools instead: it can keep the rights of the session.

| This session runs in | `<tool>` |
|---|---|
| Codex | `codex --launcher "node $SKILL/scripts/codexReviewer.mjs"` |
| Antigravity | `agy` |
| OpenCode | `opencode` |
| GitHub Copilot | `copilot` |

**Codex needs this launcher.** Without it, the reviewers keep the tool servers of the user's configuration (MCP), which work outside the sandbox: hostile text could send data out through them. Cloudflare's own option for that does not work (Codex 0.179.0), and its limits test does not see it.

**In a Codex session**, the sandbox blocks GitHub and the start of a reviewer. Ask at once, through the normal approval, to run these outside it: `prepare.mjs`, `gh`, the dependency check, `issue.mjs` and `run-agents.cjs`. In Auto mode, this normally needs no person. If the approval is refused, reply `blocked`. The path of this skill must hold no space: the runner would cut it.

## Check the limits

Once per run, before the first prompt. `<model>` is the model of the session:

```bash
node "$CF/delegate/run-agents.cjs" --harness <tool> --self-test --yes --replies "$RUN/self-test" --repo "$WORK/checkout" --model <model>
grep -c 'mcp__' "$RUN/self-test/self-test.jsonl"
```

The review can start only if the first command exits 0 and the second one prints 0 (its own exit code is then 1). Otherwise it is `blocked`: give the last lines of the output as the reason. With Antigravity on Linux, expect this answer: the reviewer can read `/tmp`, and the check refuses it (`agy` 1.6.2, 2026-12-22).

## Run the prompts

For each directory of prompts:

```bash
node "$CF/delegate/run-agents.cjs" --harness <tool> --yes --packets <prompts> --replies <replies> --repo "$WORK/checkout" --marker "<data line>" --model <model> --parallel 4 --retries 0
```

- Exit 3 means that a reply is missing. Run the same command once more: it starts only the missing ones, and they count again. Then report the gap.
- With more prompts than agents left, name those to run with one `--only <name>` each.
- For the prompts of step 4, add `--read "$WORK/notes"`: it holds the threat model. For those of the dependency check, add a second `--read "$WORK/deps-src"`.
- `<prompts>` and `<replies>` are the two directories that each step names, for example `$RUN/data/prompts` and `$RUN/data-results`.
- Codex reviewers keep a shell. It cannot write or use the network, but it can read files outside the checkout. They can also start other agents: only their instructions forbid it. Write both in `limits`.
