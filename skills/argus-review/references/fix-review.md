# Re-reading the fixes

For the workflows that fix findings (`hermes-feature`, `asclepios-bugfix`, `jalon`). A plain `argus` run never uses this file.

## How many reads

| Read | Scope | When |
| --- | --- | --- |
| 1 | the workflow's initial review, on the full diff | always |
| 2 | one fresh reader, on every fix made since read 1, the files it touches and the neighbouring behavior | something was fixed |
| 3 | one fresh reader, on the later fixes only | a fix made after read 2 changes behavior |

There is no read 4. Gather the known defects into one batch before each read, because every read must cover everything fixed so far. After the last read, stop fixing behavior: report what remains, and keep the pull request in draft while a serious defect is open. A later fix that does not change behavior needs its checks, not a read.

Regressions come mostly from the fixes themselves, and replaying the same test does not show them: that is why a behavior fix is read again. Merging other work or a new user request starts a new count, limited to what it changed.

**Nits** of read 1 are listed, and fixed only when an acceptance criterion is not met or the user would see the defect.

## Brief of the reader

Give a fresh, read-only context: this section, the absolute repository path, the patch of the fixes, the fixed findings with the harm each one caused, the specification when there is one, and the results of the checks already run.

The reader returns, for each fixed finding, `closed`, `not_closed` or `regression`, with the line or command that shows it. It then looks for new defects in the fixes and the callers, states and return paths they can affect, and reports only those with a demonstrated:

- wrong behavior, including any wrong result the user can see;
- loss or exposure of data;
- security risk.

Duplication, maintainability, conventions and style stay out, even when argus would rate them `warning`. The reader edits nothing in the repository and starts no other agent. It may run one existing test file, or one short temporary test outside the repository, to settle a doubt.
