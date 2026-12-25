# Find exploitable defects

Step 4 of `SKILL.md`, with the same `CF`, `STATE`, `RUN` and `WORK`.

Read `$CF/UNIT-REVIEW.md` and follow it with these values:

- `SKILL_DIR` is `CF`, `OUT` is `RUN`, the repository is `$WORK/checkout`
- `--skip-symlinks`: links can point outside the checkout
- `--threat-model "$WORK/notes/threat-model.md"`. The file lives in `STATE`, where no reviewer can read it, so copy it before the plan, and again each time `WORK` is new: `mkdir -p "$WORK/notes" && cp "$STATE/threat-model.md" "$WORK/notes/"`. On the first run, draft it alone with `$CF/THREAT-MODEL.md`, and list what you assumed in `assumptions`. Save the corrections of the user in `threat-model.next.md`: they replace the file at the start of the next full audit
- The answers to its questions are in the request, or in the answer to your one question: number of agents, OSV and registries allowed for public packages, source of the packages that must be read. For anything else, take the option that sends and runs less
- The reviewers of step 3 replace the agents that it names

| | Full | Incremental |
|---|---|---|
| Plan | every unit; add `--baseline "$STATE/baseline.json"` when it exists, to keep the ids | `--baseline "$STATE/baseline.json" --stale-only` |
| Merge | same `--baseline` | same `--baseline`, even when the planner exits 10 (nothing changed) |
| Second unit pass | the units that `advise.cjs --second-pass` names | none |
| Second check | every finding, `--check-severity low` | same |
| Passes | all those of `$RUN/advise.json` | cross-unit round 1, dependency check, variant search |

Keep this order. A second check that starts too early is paid twice:

1. Review the units, and merge.
2. Do the second unit pass, and merge both result directories together.
3. Only then, do the second check of every finding.
4. Run the passes, one after the other. Each one reads what the previous ones found.

Run the history lens only if `isHistoryClean` is `true` in `prepare.json`. That pass copies old changes, which are not masked, into its prompts. Otherwise, report it as a gap.

The dependency check needs the sandbox proxy. In Claude Code, also give the Bash call `api.osv.dev` and the registry of the project (`registry.npmjs.org` for npm) in `allowed_domains`:

```bash
NODE_USE_ENV_PROXY=1 node "$CF/deps/scan-deps.cjs" --repo "$WORK/checkout" --out "$RUN/deps" --advisories --fetch-sources "$WORK/deps-src" --yes --skip-symlinks
```

Add `--private <prefix>` for each private prefix of the request: the script cannot recognize a private package that is hosted on the public npm registry. It downloads the source of the affected packages to read it, and runs none of it. Everywhere `UNIT-REVIEW.md` says `$OUT/deps/src`, for example after `--context`, write `$WORK/deps-src`: inside the current directory, your tool could load a `CLAUDE.md` or an `AGENTS.md` found in a package.

In a full audit, after the dependency check and before round 2 of the cross-unit pass, ask Cloudflare's script which public packages would settle an open question: the command with `--dep-sources` in `UNIT-REVIEW.md` names 5 at most, and prints two commands. When the request or the answer to your question allows it, run them with the prefix `NODE_USE_ENV_PROXY=1`: `--sizes` first, then the download into `$WORK/deps-src`, if the total stays under 50 MB. Otherwise, write the names in `gaps`: their questions stay open.

Finish with this command, which writes `$RUN/final.json`. In an incremental run, it lists the passes that were left out: this is expected.

```bash
node "$CF/unit-review/final-report.cjs" --out "$RUN" --repo "$WORK/checkout"
```

If the request asks to read everything twice, do all of this again in a second run directory: two audits find more than one, at twice the price. Then run the last command again with `--also <that directory>`.
