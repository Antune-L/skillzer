---
name: heavy-check
description: "When a typecheck, whole-package lint, test suite or build is about to run on a machine that other agents or sessions share, or the machine is overloaded by parallel checks — 'heavy-check', 'la machine est saturée', 'un seul contrôle à la fois', 'run checks one at a time'. Runs the command when no other heavy check holds the machine and enough memory is free. Also before opening automated browsers there ('trop de navigateurs')."
---

# heavy-check — one heavy check at a time per machine

Several agents that start a typecheck, a linter and a test suite in the same minute can exhaust memory and freeze the machine for an hour. Each check is fine alone. `heavyCheck.py` makes them take turns. Automated browsers have their own limit, in [Browsers](#browsers).

## When NOT to use

- A check that never ends or stays idle: dev server, watch mode, browser session. It would keep the lock. For browsers, use `browserSlots.py` below.
- A quick targeted check (one test file, lint on the touched files): run it directly.
- A cloud sandbox or CI job that nothing else shares.
- Deciding which checks to run: that stays with the calling skill (`hermes-feature`, `talos-autopilot`).

## Run

```bash
python3 <skill-dir>/scripts/heavyCheck.py --need-mb 1024 --wait 60 -- <command> [arguments] > <log file> 2>&1
```

- `<skill-dir>` is the absolute path of this skill's folder. Give it to every subagent that runs checks.
- Wrap the outermost command once. A wrapped command that calls the script again runs directly, without waiting for itself.
- For a compound command, wrap a shell: `-- bash -c '<commands>'`.
- Raise `--need-mb` when the check is known to need more memory.
- The wait counts in the shell tool's time limit (2 minutes by default in Claude Code). When the wait plus the run can exceed it, run in the background, where a longer `--wait` is safe.
- When the command ends, the script stops what is left of its process group. A process that changed group or session survives.
- `JALON_CHECK_LOCK_HELD` in the environment, whatever its value, skips the lock and the memory check. The script sets it for nested calls: never export it yourself.

## Read the result

| Exit code | Meaning | Next step |
| --- | --- | --- |
| the command's own | the check ran | read its output |
| 2 with `usage:` | the call to the script is wrong | fix the call |
| 75 with `NOT STARTED` | no turn, or not enough memory, within `--wait` | do other work, then retry |
| 75 with `cannot open` | the lock file cannot be opened, for example in a sandbox | do not retry: report the check as not run and the folder to allow |
| 127 with `command cannot start` | the command does not exist | fix the command |
| 128 + signal number with `cancelled` | stopped before the command started | not a result; do not retry a run the user stopped |

`NOT STARTED` is never a pass. After three refusals, report the check as not run with the printed reason. Never run it outside the script to skip the queue, and never stop another agent's process to get a turn.

When the script itself cannot run (no Python 3.8 or later, Windows without WSL), run the check directly and say so.

## Browsers

Each agent that opens a few browsers is reasonable alone; several at once saturate the processor and slow every test down. `browserSlots.py` starts a command only when the browsers it opens fit under the machine's limit of 12.

```bash
python3 <skill-dir>/scripts/browserSlots.py --count 4 --wait 600 -- <command that opens 4 browsers>
```

- `--count` is the number of browsers the command opens, 1 by default and 12 at most.
- **Wrap the command that opens the browsers**, for example `-- playwright-cli -s=<name> open <url>`, not the later ones. The places are reserved while it runs; afterwards the script counts the browsers still open, whoever opened them, so closing them is what frees the places.
- A test command that opens and closes its own browsers can be wrapped whole. Its browsers then count twice while it runs, which only makes others wait longer.
- Requests are served one at a time, so a large one is not overtaken forever by small ones.
- Exit codes are those above. 75 with `NOT STARTED` prints how many browsers are open: close your own, do other work, then retry. Never close another agent's browsers. 75 with `cannot reserve` means a sandbox: a retry there always fails.
- **Run it outside an agent sandbox**, with the server the browsers open: inside one, it can neither write its reservation nor see the other browsers. Keep builds and checks inside.
- A waiting request gives up when the process that started it ends.
- It counts Chromium browsers driven by an automation tool on this machine, not the user's own browser, Firefox or WebKit.
- Keep both limits separate: never open browsers from a command run by `heavyCheck.py`, which would block every build for the length of the test.

## Gotchas

- **A runner killed with SIGKILL cannot stop its command.** The command goes on and normally keeps the lock until it ends. Confirm that an orphan comes from your run before stopping it.
- **The lock belongs to a user account**: agents running under another account or in a container do not share it.
- **Free memory is lower than `free` shows when agents run in a memory-limited control group (cgroup).** The script reads the limits of its own group and its parents. On macOS it cannot read memory and only applies the lock.
