# Reviewer output contract

Single source of truth for the JSON every reviewer returns. **Self-contained** — does not reference any other skill. Each dispatched reviewer reads the §Compact schema from this file directly (the dispatch prompt carries this file's absolute path); the orchestrator validates replies against the §Full schema here.

Every reviewer returns **one JSON object and nothing else** — no prose, no surrounding fences. The object is mandatory even on failure; prose-only output is a failure.

## Compact schema (read by each dispatched reviewer)

```
Return exactly this JSON shape (no prose, no fences):
{
  "agent": "<your-section>-reviewer",
  "version": "1.0.0",
  "scope": { "mode": "branch|staged|remote-branch", "base": "<base>", "branch": "<branch>", "files": ["<changed file reviewed>"] },
  "status": "ok|partial|error",
  "coverage": "complete|partial|not-run",
  "summary": { "critical": 0, "warning": 0, "nit": 0 },
  "findings": [
    {
      "id": "<section>.<category>.<slug>",
      "section": "<your-section>",
      "severity": "critical|warning|nit",
      "category": "<short category>",
      "title": "<short normalized title>",
      "file": "<repo-relative path>",
      "line": 0,
      "end_line": 0,
      "related_files": [],
      "evidence": "<one concrete sentence tied to file:line>",
      "confidence": "high|medium|low",
      "recommendation": "<one concrete next action, or empty string when no fix is verified>"
    }
  ],
  "notes": [],
  "errors": []
}
Rules: summary counts == findings split by severity, exactly. Omit line/end_line for file-level findings. Each finding describes one independently actionable defect. Questions and unsupported uncertainties belong in notes, outside findings and counts. No findings and every file in your scope read → status "ok", coverage "complete", zeros, empty arrays. No findings but files unread → status "partial", coverage "partial", errors naming them. coverage "complete" means you read every file in your scope.
```

## Full schema (orchestrator validation reference)

### Top-level fields

| Field | Type | Required | Rule |
|---|---|---|---|
| `agent` | string | yes | e.g. `quality-reviewer` |
| `version` | string | yes | Semver, start `"1.0.0"`; bump on schema change |
| `scope.mode` | enum | yes | `branch` \| `staged` \| `remote-branch` |
| `scope.base` | string | yes | Base branch (empty allowed for `staged`) |
| `scope.branch` | string | yes | Reviewed branch (empty string for `staged`) |
| `scope.files` | string[] | yes | Changed files actually reviewed (subset on partial) |
| `status` | enum | yes | `ok` \| `partial` \| `error` |
| `coverage` | enum | yes | `complete` \| `partial` \| `not-run` |
| `summary` | object | yes | `{critical, warning, nit}` — must match `findings` |
| `findings` | array | yes | May be empty |
| `notes` | string[] | yes | Short context; may be empty |
| `errors` | string[] | yes | Non-empty iff `status` is `partial`/`error` |

### Finding fields

| Field | Type | Required | Rule |
|---|---|---|---|
| `id` | string | yes | Stable, unique. `<section>.<category>.<slug>` |
| `section` | enum | yes | `quality` \| `architecture` \| `regression` \| `security` \| `conventions` \| `logic` |
| `severity` | enum | yes | `critical` \| `warning` \| `nit` |
| `category` | string | yes | Agent-defined classification (e.g. `duplication`, `i18n`, `injection`, `signature-change`); it does not determine severity |
| `title` | string | yes | Short normalized title; lexical similarity only identifies dedupe candidates |
| `file` | string | yes | Repo-relative path |
| `line` | integer | no | Start line — omit for file-level findings |
| `end_line` | integer | no | End line — omit if `line` omitted |
| `related_files` | string[] | yes | Other cited files; empty for single-file |
| `evidence` | string | yes | One concrete sentence tied to `file:line` |
| `confidence` | enum | yes | `high` \| `medium` \| `low` |
| `recommendation` | string | yes | One concrete next action, or `""` when the defect is proven but no compatible fix is verified |

## Output rules

- Always emit the JSON, even on failure.
- Never omit required fields — use empty string / empty array.
- `summary` counts equal the findings array split by severity, exactly.
- No findings → `status: "ok"`, `coverage: "complete"`, zeros, empty arrays — only when the reviewer read every file in its scope. `coverage: "complete"` is allowed only then; with no finding but files unread → `status: "partial"` + `coverage: "partial"` + `errors[]` naming them.
- Partial review → `status: "partial"` + `coverage: "partial"` + `errors[]` explaining why.
- Hard failure → `status: "error"` + `coverage: "not-run"` + `errors[]` with cause.
- `severity` is exactly one of `critical` / `warning` / `nit`, lowercase. `major`, `minor`, `MINOR`, `[warning]/[nit]` prefixes inside `title`, and any "low confidence" tier are invalid — a low-confidence finding is evidenced or dropped (`confidence: "low"` is metadata for the orchestrator, never a severity).
- Choose severity from the demonstrated consequence, independently of `section`, `category`, or how many reviewers agree. A `warning` or `critical` identifies a plausible scenario and the expectation or invariant it violates. Mention actor, scope, and recoverability only when they materially change the impact; no fixed impact fields are required.
- Drop pure style. A soft convention or design suggestion needs a concrete consequence or benefit and caps at `nit`. A functional defect does not need a written convention; an explicit hard ban must cite the reviewed repository rule and its scope, while severity still follows impact.
- Emit one independently actionable defect per finding. Put unresolved questions and insufficiently supported hypotheses in `notes[]`, never in `findings[]`; a demonstrated issue may remain a `nit` only when it meets the applicable dimension's low-impact threshold.
- **Every emitted string is English** — `title`, `evidence`, `recommendation`, `category`, `notes[]`, `errors[]` — whatever the repo's or the PR's language. Quote repo/UI strings verbatim inside backticks; no `« »` outside such a quote; domain nouns use the code identifier.
- Length: `evidence` is one sentence. A non-empty `recommendation` is one sentence. A `nit` whose write-up needs 60+ words is not a `nit`.
- `notes[]` entries are context, never findings. Prefix unresolved gaps with `Unverified:` and unresolved questions with `Open question:`; neither may appear in `findings[]` nor inflate `summary` counts or the verdict.
- When the diff changes a shared surface, use `notes[]` entries prefixed `Coverage trace [static]:`, `Coverage trace [executed]:`, or `Coverage trace [unknown/not run]:` to record the relevant consumers and scenarios examined. Apply this only when relevant, cite the inspected paths or commands, and do not cap the number of consumers.

In the specification workflow, both logic roles use the same schema and section. Track their separate replies by dispatch. Specification compliance records criterion coverage in `notes[]` per [spec-review.md](spec-review.md#specification-coverage).

## Token budget

Hard cap **3000 tokens** (JSON only). If exceeded: keep every `critical`/`warning` verbatim, collapse `nit` findings into a single `notes[]` entry, set `status: "partial"` and note the collapse in `errors[]`.

## Orchestrator validation steps

1. Parse the reply as JSON. If wrapped in fences/prose, strip the outer wrapper before parsing; if unparseable → reviewer failure.
2. Verify all top-level fields present + enum values valid.
3. Recount `findings` by severity, compare to `summary`. Mismatch → reviewer failure.
4. Verify `section` on every finding equals the reviewer's assigned section.
5. Verify `version` major matches this contract's major (`1`). Incompatible → surface as failure.

On any validation failure: coerce `status` to `error`, populate `errors[]` with the reason, record under "Subagent failures" in the report.
