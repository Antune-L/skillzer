# Closing after merge

Shared by `hermes-feature`, `asclepios-bugfix` and `talos-autopilot`; keep the three copies identical.

Run it once the pull request is merged: the run merged it, or the user says it is merged or asks to merge and clean up. It removes only what this run created and never forces anything.

1. **Confirm the merge.** `gh pr view <pr> --json state,headRefName,headRefOid,isCrossRepository` must show `state` = `MERGED`. Otherwise stop: nothing is cleaned.
2. **Worktree.** Remove it only when this run created it, as noted when it was created. Without that note, for example in a later session, delete nothing and give the user the commands. If `git -C <path> status --porcelain` prints anything, keep it and report the uncommitted files. When the worktree holds both `.wt-project` and `teardown-worktree.sh`, first run `<path>/teardown-worktree.sh` without arguments: it deletes this worktree's own containers and volumes, whose project name is lost with the worktree. If it fails, or `.wt-project` exists without that script, keep the worktree and report the project name. Then leave it (`ExitWorktree` with `action: "keep"` in Claude Code), then from the main checkout run `git worktree remove <path>` and `git worktree prune`. Never `--force`.
3. **Local branch.** If the branch is checked out, switch to the default branch first when `git status --porcelain` is empty; otherwise keep it. Then `git branch -d <branch>`. After a squash or rebase merge `-d` refuses because the commits are not in the base: use `git branch -D <branch>` only when `git rev-parse <branch>` equals the `headRefOid` from step 1, so no unpushed commit is lost.
4. **Remote branch.** When GitHub did not delete it on merge (`git ls-remote --heads origin <branch>` still prints it), run `git push origin --delete <branch>` only if `isCrossRepository` is false and the sha `git ls-remote` prints equals `headRefOid`. If that is refused (permissions, protection), do not try another way: give the user the exact command to run.
5. **Never delete** the default branch, a branch or worktree this run did not create, or anything with uncommitted or unpushed work.
6. **Report** in one line what was removed and what was kept, with the reason.
