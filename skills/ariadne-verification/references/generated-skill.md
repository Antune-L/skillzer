# Contract of the generated `verify-<app>` skill

The generated skill is read cold, mid-task, by an agent that has never seen the app. Write for that reader.

## Frontmatter

```yaml
---
name: verify-<app>
description: "Launch and drive <app> (<surface>) to prove a change works like a user would see it. Use before declaring a UI, API or CLI change done, when reproducing a bug report, or when a PR needs verification evidence."
---
```

Without frontmatter the skill never registers. The description names the app, the surface and when to reach for it.

## Sections

### Launch

- Exact command, from the repo's own scripts. Ports and data directory from environment variables so two worktrees can run side by side.
- Readiness: the log line or HTTP response that means an action will succeed.
- From an empty data directory: migrations and seed included.
- Teardown command.

### Doctor

One read-only command or script printing: process alive, build identity (commit sha or version the app reports), port owned by this run, sign-in valid. Run first, after any surprise, and after any failed drive.

### Drive

- The harness: `playwright-cli` or the repo's existing Playwright setup for web, a PTY/tmux recipe for CLIs, HTTP for APIs, the platform tool for mobile.
- Real selectors from this repo. Order of preference: role and accessible name, label, `data-testid`, purpose-named data attribute.
- One browser session per run, named uniquely (for example after the branch or worktree), never the default session: parallel runs that share a name break each other.
- Point to `features/` for per-feature steps.

### Evidence

- Proof standard: the action and the resulting state, not only the final screen; side effects checked separately (read-only query, file, locally captured email).
- Where evidence goes (a path ignored by git, or attached to the PR), and naming: `<feature>-<step>-before|after.png`.
- What a PR description must include: the feature exercised, the evidence links, the command output.

### Cleanup

Stop the processes and containers this run started, by PID or name recorded at launch. Remove scratch data. Keep evidence. Run cleanup after every failed iteration too.

### Helpers

Every script shipped is executable, and its invocation appears in the skill body with its arguments. A helper the reader must reverse-engineer is not a helper.

## Proving the generated skill

Run launch, doctor, one mapped feature, evidence capture and cleanup, then list the evidence path. If proved in a stand-in (local stack instead of a preview environment), list each setup step the real target will not have; those stay unverified.
