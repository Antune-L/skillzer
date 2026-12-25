# Merge gate by cost of undo

The agent labels the change; the mapping from label to gate is fixed before the run, in the contract or in repository rules (required reviews on paths, CODEOWNERS, branch protection).

| Tier | Typical changes | Gate |
| --- | --- | --- |
| One-click undo (revert one commit) | docs, tests, one function, small user-reported bug fix behind no shared contract | `full` mode may merge: independent live proof at the head commit + green CI + required reviews satisfied |
| Cleanup undo (fix what it touched) | shared helpers, schemas, auth flow, public API, visible UI changes | stops at verified and green; a human reviews; a second opinion in a fresh context is attached |
| No undo (it already happened) | database migrations on shared data, data deletion (except the local volumes of a worktree the run created, when the Grant names them), sent emails or messages, payments, secrets, production deploys | a human approves and performs it; no score or grant unlocks it |

## Before calling `gh pr merge`

1. The verifier's verdict names the exact head sha it proved, and the evidence links; or a light check (SKILL.md §4) names the head sha and confirms its diff from the proved sha is wording-only.
2. `gh pr view <pr> --json headRefOid -q .headRefOid` equals the verified sha, and `gh pr checks <pr>` is green. Read the head sha again just before merging: a push in between changes what the checks cover.
3. Fetch the base: if it changed code the patch calls or depends on, rerun the patch's checks on the merge result first.
4. Merge pinned to the sha: `gh pr merge <pr> --auto --squash --match-head-commit <sha>` (use the repo's merge method if it is not squash). `--auto` waits for required checks and reviews and never bypasses them; when the branch requires a merge queue, the PR joins the queue instead of merging.

## Trust metric

Track, per week, merged agent PRs and how many were reverted or needed a follow-up fix. Widen the one-click tier only while that rate stays low; narrow it after a revert and run `hephaestus-correct` on the cause.
