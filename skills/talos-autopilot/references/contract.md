# Run contract and decision log

## Contract template

```markdown
## Autopilot contract — <date>, <repo>@<base sha>

- Goal: <one sentence>
- Finish condition: <predicate checked by command, e.g. `pnpm test parser` passes AND `git grep -c oldParse` = 0>
- Items: <list, or "single task">
- Isolation: <worktree per item off origin/<base> | cloud sandbox>
- Mode: stack | full
- Grant: <only what the user said, e.g. commit and push own branches, open PRs, merge one-click-undo items: <names>, delete own merged branches and worktrees with their local containers and volumes; nothing said = nothing granted>
- Not granted: anything else, including every irreversible action
- Budget: <rounds per item, max wall time or tokens>
- Escape hatch: if truly stuck, stop the item and write up why
- Verification: <verify-<app> journeys per item>, <test commands>
```

A good overnight hand-off is short:

```text
talos stack: migrate every caller to the new parser, one PR per package, off origin/<base>.
done means zero old callers, parser fixtures pass, old API deleted.
keep a decision log. don't ask me before committing. if truly stuck, stop and write up why.
```

## Decision log

Tab-separated or a Markdown table, one row per iteration, appended, never rewritten:

| Time | Item | Phase | Decision | Reason | Evidence | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 02:14 | pkg-api | fix | replace `oldParse` in 6 files | finish condition: 6 callers left | `git grep` output in log/0214.txt | kept, 0 callers |
| 02:31 | pkg-web | verify | discard change | journey `search` failed: empty results | screenshot search-after.png | discarded |

Keep it with the run state, not in product code. Commit it only when a reviewer needs the trail.

## Stuck detection

Record for each spawned agent its id, item and an expected runtime. At each check: an agent is stuck when it errors, cannot start, or shows no new commit or log row past its expected runtime. Replace it from its last pushed state with a brief that includes the last failure and the hypotheses already eliminated.
