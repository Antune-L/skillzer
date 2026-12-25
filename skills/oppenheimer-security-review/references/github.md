# Judge the answers of GitHub

`scripts/github.mjs` writes one entry per check in `$RUN/github.json`:

- `read` — `value` is the answer
- `unavailable` — GitHub refused, and `reason` says why. "Disabled" is a fact that you can report. "Upgrade" or "Not Found" only means that nobody could read it: never conclude that the protection is absent
- `failed` — nothing is known. The report says it alone

An answer becomes a finding, with the source `github` and the name of the check as `id`, in these cases:

| Check | Finding when |
|-------|--------------|
| `workflowToken` | `default_workflow_permissions` is `write`, and a workflow does not lower it |
| `actions` | A workflow of `.github/workflows/` uses an action of another owner without a commit id. Quote its line |
| `branchProtection`, `branchRules` | Both are readable and empty, and more than one person or key can write |
| `deployKeys` | `read_only` is false, or `last_used` is several months old |
| `webhooks` | `hasSecret` or `isTlsChecked` is false |
| `collaborators` | Someone has more than `read` and the user did not name them: proposal "Decide", because only the user knows |
| `selfHostedRunners` | There is one, and the repository is public |
| `environments` | A production environment has no protection, and other people can write |
| `dependabotEnabled`, `secretScanningAlerts` | Disabled: proposal "You". Both can need a paid plan on a private repository: say it, and do not promise that the switch exists |
| `dependabotAlerts`, `codeScanningAlerts` | An alert matters: join it with the finding of the dependency check that has the same id |
