# Transcript locations, filters and routing

Formats observed on Claude Code and Codex sessions in December 2026. Re-check a field name on one real file if a filter returns nothing: the formats are internal and change.

## Claude Code

Directory: `~/.claude/projects/<project-dir>/`, where `<project-dir>` is the session's working directory with every character other than a letter or digit replaced by `-` (for example `~/work/my.app` becomes `-<home path>-work-my-app`). One `.jsonl` file per session.

```bash
dir=~/.claude/projects/$(pwd | sed 's#[^A-Za-z0-9]#-#g')
ls -t "$dir"/*.jsonl | head -20

jq -r 'select(.type=="user" and (.message.content|type)=="string") | .message.content' FILE.jsonl
jq -r 'select(.type=="user" and (.message.content|type)=="array") | .message.content[] | select(.type=="text") | .text' FILE.jsonl
```

Assistant text, for the final answers of a session:

```bash
jq -r 'select(.type=="assistant") | .message.content[]? | select(.type=="text") | .text' FILE.jsonl
```

User entries whose content is an array also carry tool results; keep only `text` parts. Skip texts starting with `<` (injected reminders and command wrappers) and harness notices such as `Delegated task node:`. Some hosts append a context block to the user's own words (for example `<t3_context …>`): keep only the text before it.

## Codex

Directories: `~/.codex/sessions/YYYY/MM/DD/rollout-<timestamp>-<id>.jsonl` and `~/.codex/archived_sessions/rollout-*.jsonl`. The first line is `session_meta` with `payload.cwd`. `payload.thread_source` is `null` for a session the user started, and set (`subagent`, `guardian_review`) for subagent and approval-review sessions, whose first message is an agent's brief: the loop below skips them.

```bash
for f in $(find ~/.codex/sessions ~/.codex/archived_sessions -name 'rollout-*.jsonl' -mtime -30); do
  meta=$(head -1 "$f")
  [ "$(echo "$meta" | jq -r '.payload.cwd')" = "$(pwd)" ] || continue
  [ "$(echo "$meta" | jq -r '.payload.thread_source // "null"')" = "null" ] || continue
  echo "$f"
done

jq -r 'select(.type=="response_item" and .payload.type=="message" and .payload.role=="user")
  | .payload.content[]? | select(.type=="input_text") | .text
  | select((startswith("<") or startswith("# AGENTS.md") or startswith(">>>") or startswith("The active permission") or startswith("Planned action JSON") or startswith("The following is the Codex agent history") or startswith("Act as the review sub-agent") or startswith("[T3 Code:") or startswith("Retained source order") or startswith("Host notice:")) | not)' FILE.jsonl

jq -r 'select(.type=="response_item" and .payload.type=="message" and .payload.role=="assistant") | .payload.content[]? | select(.type=="output_text") | .text' FILE.jsonl
```

Codex stores injected context as user messages too (environment blocks, `AGENTS.md` contents, permission and orchestration notes). The filter drops the prefixes seen in December 2026, but such a list is never complete: spot-check the first kept message of each session and extend the list when another injected block shows up. Sessions started by an orchestrator or a parent agent ("Act as the review sub-agent…", a delegated brief) begin with an agent-written brief, not the user's words: exclude them from a harvest, or count only later messages.

## Large files

Never read a transcript whole. Filter with `jq`, then `rg -n` for the topic, then open only the lines around a hit. Run the harvest in a subagent when more than a handful of sessions match, and bring back only the table.

## Routing

| Symptom in transcripts | Layer | Destination |
| --- | --- | --- |
| Agent could not see something (logs, the running app, a dashboard) | harness: tool | a read-only tool, MCP server or `ariadne-verification` |
| Agent retried an approach already abandoned | harness: memory | "never" entry in the state document |
| "Done" claimed without proof, user had to check | loop: check | required check or verification step in the relevant skill |
| Same code mistake corrected twice | codebase | `hephaestus-correct` |
| Same workflow re-explained | process | new skill or a step in an existing one |
| Two parallel agents duplicated or contradicted each other | graph: split | a splitting or batching rule in the orchestrating skill |
| Tone, format, language of replies | user preference | user-level instruction file |
