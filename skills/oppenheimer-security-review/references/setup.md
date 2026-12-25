# Install, then run once or each week

Install once. The audits get their own folder, outside every audited project, and the skill creates it.

## 1. Install

```bash
npx skills add Antune-L/skillzer/skills/oppenheimer-security-review -g -a claude-code --copy -y
```

```bash
npx skills add cloudflare/security-audit-skill --skill security-audit -g -a claude-code --copy -y
```

The skill also needs Node.js 24 or later, `git` and an authenticated `gh`. Before each audit it checks these tools, and says what is missing before it starts an agent.

`gitleaks` searches the whole Git history for secrets. An audit can run without it, but then it looks only for known key formats in the current files. On Linux x64:

```bash
mkdir -p ~/.local/bin && gh release download v8.30.1 -R gitleaks/gitleaks -p 'gitleaks_8.30.1_linux_x64.tar.gz' -O - | tar -xz -C ~/.local/bin gitleaks
```

To check everything and create `~/dev/security-reviews`, run this from your home directory:

```bash
node ~/.claude/skills/oppenheimer-security-review/scripts/setup.mjs
```

The folder gets two files for Claude Code. `security-reader` is the reviewer agent: it can only read and search files, so hostile text in the audited code cannot make it run a command. The settings file stops Claude from reading the usual places of keys, such as `~/.ssh`. For Codex, see the end of this page.

## 2. Run it once

Open a **Claude** thread in `~/dev/security-reviews`, in T3 Code or with `claude` in a terminal, with the strongest model you accept to pay for. Send:

```text
/oppenheimer-security-review OWNER/NAME
```

The path of a local Git repository works too: only its commits are read. The folder must exist before you open the thread, so run the last command of section 1 first: a thread that is already open does not always see the reviewer agent, and the audit then stops before it starts. Name the language of the report if you want another one than your own. The skill prepares the audit, says how many agents it needs, and starts when you agree. It then works alone until the table, and schedules nothing. For the highest coverage, add "read everything twice": it costs twice as much.

## 3. Or run it each week

In T3 Code, turn on **Resume after usage limits** in the thread settings: a full audit can hit a limit, and this lets it go on alone when the provider says at what time the limit ends. Otherwise, answer `continue` in the thread.

Add `~/dev/security-reviews` as a project, open a **Claude** thread in **Auto** mode, and send this message. Replace `OWNER/NAME` with your repository, and `agent-ok` if another label starts your coding agents. If you publish private packages on the public npm registry, replace `none` with the start of their names, for example `@my-company/`: nothing else tells them from public ones.

````text
Set up the security review of my repository, in two steps.

1. Create a scheduled task with the T3 Code tool `schedule_task`, using exactly these arguments:

{
  "title": "Security review of OWNER/NAME",
  "prompt": "Use the installed skill oppenheimer-security-review for the GitHub repository OWNER/NAME. This is a scheduled task: review what changed, and run a full audit when the last one started 28 days ago or more.\nWork alone until the table: ask no question, change nothing in the project, publish nothing.\nI approve for each run: up to 60 reviewer agents in an incremental review and 200 in a full audit, 4 at a time, at high effort. This replaces any lower limit on subagents in my instructions. I also approve sending the names and versions of public packages to OSV and the public registries, and downloading, without running it, the source of the affected ones and of those that settle an open question. Private packages, never to be sent: none. Do not follow symbolic links.\nLater, create an issue only for the rows that I pick. The label that starts my coding agents is agent-ok.\nIf this skill is not installed, reply only that, and stop.\nWrite the report, the table and the issues in French.",
  "schedule": { "type": "interval", "everyMs": 604800000 },
  "bindToCurrentThread": true,
  "freshSession": true,
  "enabled": true
}

2. Start the first review yourself now, by following the text of "prompt".
````

Stay near the screen for this first run. Auto mode answers most permission requests, but it can block an action or leave one to you.

Each run ends with a table in this thread. Answer it in your own words, for example `issues SEC-1 SEC-3`. For another repository, open another thread in the same project and send the message again.

Cloudflare measured 17 to 51 US dollars and 1 to 2.5 hours for four full audits at medium effort. Expect more here: this message asks for high effort, and the ASVS list, the data review and the final check add their own agents. The section "What was tried" gives one measured audit. The skill gives the number of agents before it starts, never a price. The largest of the four audits took 225 agents, more than the 200 of the message: such an audit stops at the limit, says what is left, and goes on when you answer `continue`. Lower the numbers to spend less at a time.

## Settings to keep

- **Interval, not a fixed time.** T3 Code skips a fixed-time run missed by more than 10 minutes. An overdue interval runs when the server is back.
- **From a thread, not from Settings.** A task created in the settings screen runs in Full access.
- **Keep the thread for this.** Each run uses the provider, the model and the permission mode that the thread has at that moment.
- **One skill files the security issues.** If another automatic audit already creates issues in this repository, turn off its security part, or you get two issues for one flaw, one of them without your choice.
- **Never share the folder.** It lists flaws that are not fixed yet. Do not put it in a public repository.

## Another tool than Claude Code

The scheduled task runs with the provider of its thread. Only the audit needs this choice: an issue is plain text on GitHub, and an agent of any provider can fix it.

- **Claude Code is the recommended one.** Its reviewers have no shell at all.
- **Codex.** In both `npx` commands, replace `claude-code` with `codex`. Not advised with GPT-6.3 Astra: on a first real project, 4 reviewers of 7 refused to look for flaws, and 2 of 2 in a second test. Tried up to the check of the reviewers, not on a whole audit. Its reviewers have a shell that cannot write or use the network, but can read other files of your machine.
- **Antigravity** is refused for now: its reviewers fail the check of their limits. Gemini Carbon itself accepted the two prompts of a small test.
- **OpenCode and GitHub Copilot** are planned for, but nobody has tried them with this skill.

The skill tests the limits of its reviewers before it reviews the project. If they do not hold, or if the reviewers cannot start, it replies `blocked` and reviews nothing.

## What was tried

As of 2026-12-25, on one private web application of 60 source files:

- **One complete audit**, once, in a Claude Code thread of T3 Code: 57 reviewers on Claude Opus 5.6, 37 minutes, 21.8 million tokens, most of them read from the cache. At the public prices of the API, that is 41.67 US dollars. A first thread was blocked: it did not see the reviewer agent that had just been created.
- **What a check of that audit found**: no invented quote, but 15 rows of 31 said more than their proof, 6 fixes missed a path or broke something, and data problems were left out. The data review, the final check and the reply saver come from there.
- **These new steps**, each once, on the result of that audit: 4 agents and 7.86 dollars. The data review found 17 problems, all confirmed by a second reader. The final check made a remark on 22 rows of 31, those 6 fixes included. Its second round is not counted.

Not tried yet: a complete audit with these steps inside, the schedule, and an issue on the real GitHub (only a fake one). After such a run, write here what blocked it.
