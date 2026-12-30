# Aggregated report format

Template for Argus's final output. Verdict + confidence header, per-section findings, one global action list. Self-contained.

## Structure

```
# Argus — <branch> vs <base>  [light | full | content]

**Verdict:** <blocking | needs-attention | pass> · **Confidence:** <high | medium | low> · **Review status:** <complete | incomplete>
**Scope:** <N> files (+<X> / -<Y>) · <K> generated/lock/snapshot files ignored
**Reviewers:** quality · conventions · regression · logic[ · architecture · security][ · specification compliance] (content: logic · regression)
**Intent access:** <source references each role received, or no access. Record any exposure or source gaps.>
**Coverage:** <one line per top-level dir in the diff with its file count and finding count — e.g. `apps/server 14 files · 6 findings — apps/mobile 12 files · 0 findings`. Scope comes from the FILE LIST, never from the PR title/description; a dir with many files and zero findings is a visible fact the user can challenge, not a silent implication of "clean" (real misses clustered exactly in the zero-finding dirs of two audited PRs).>
**Coverage trace:** <only when shared surfaces are affected: relevant consumers and scenarios from reviewer `notes[]`, each marked `static`, `executed`, or `unknown/not run`, with path or command references; no arbitrary consumer cap>
**Project checks:** <typecheck, lint, tests: passed or failed at <sha> per CI or the caller | not verified. Local report only.>
**Unverified:** <consolidated unresolved gaps from `notes[]`; omit when none>
**Open questions:** <at most 2 useful unresolved questions from `notes[]`; omit when none; outside findings, counts, and verdict>

## Summary

| Section      | Critical | Warning | Nit |
|--------------|----------|---------|-----|
| Quality      | X        | Y       | Z   |
| Architecture | X        | Y       | Z   |  ← omit row in light
| Regression   | X        | Y       | Z   |
| Security     | X        | Y       | Z   |  ← omit row in light
| Conventions  | X        | Y       | Z   |
| Logic        | X        | Y       | Z   |
| **Total**    | **X**    | **Y**   | **Z** |

(Only include rows for dispatched dimensions. Both logic roles share one Logic row. Count final unique causes after verification or arbitration.)

When an ordinary verifier filtered findings or left an unverified section:

```
**Verifier:** <D> refuted or intentionally harmless and removed · <U> unresolved and moved to notes<optional: · sections unverified>
```

---

## Quality        — grouped by file
## Architecture   — grouped by concern (full only)
## Regression     — grouped by changed symbol
## Security       — grouped by vulnerability class (full only)
## Conventions    — grouped by rule family
## Logic          — grouped by business rule / intent item
## Specification coverage   — criterion IDs, sources, outcomes and evidence, or reason unavailable
## Arbitration   (specification workflow only)
## Subagent failures   (only if a reviewer, required verifier or arbiter failed)
## Recommended next actions
```

### Per-finding rendering

```
### `path/to/file.ts`

#### [warning] L42-L58 — Duplicated geocoder client setup
`createGeocoderClient` block repeated verbatim across 3 controllers (also `stops.controller.ts:21`, `routes.controller.ts:30`).
**Fix:** <verified recommendation; omit this line when `recommendation` is empty>
```

Keep each finding to: severity tag · `file:line` · one-line title · one evidence sentence · one fix sentence when `recommendation` is non-empty. Omit the `Fix:` line when no compatible remediation was verified. No diff blocks, no long quotes.

## Aggregation rules

1. **Verdict first**, before the summary table (`blocking` / `needs-attention` / `pass`). If arbitration failed, use `pending arbitration` locally and label candidate counts provisional.
2. **Confidence next to verdict** (`high` / `medium` / `low`).
3. **Sort within each section** by severity (critical → warning → nit), then `file` A–Z, then `line`.
4. **Omit empty dimension sections** after a complete review: the summary table already shows the zeros. For a partial or failed review with no findings, name the gap instead.
5. **Total row** equals the sum of section rows — recount after refutation removal, uncertainty moves, severity changes, composite splitting, and semantic consolidation, then derive the verdict from those same counts.
6. **Recommended next actions are global** — a critical regression and a critical convention ban compete on one prioritized list.
7. **Dedupe before rendering** — split composite findings first, then consolidate across sections only when root cause, harmful consequence, and corrective action all match. Titles and line proximity identify candidates only. Preserve reviewer provenance internally; distinguish unique-cause counts from required comment/anchor counts when one cause needs several threads.
8. **Specification coverage** lists each criterion with its status and evidence or gap reason. On the ordinary path, state why this coverage was unavailable. Show unread files or unchecked required sources even when there are zero findings.
9. **Arbitration** records the reason and source evidence for each dropped or unresolved group and any verified conflict between a requirement and observed behavior. When arbitration fails, list provisional candidates and returned dispositions separately. Omit the final counts. Mark the review incomplete.
10. **Subagent failures** names the affected role, scope and cause for any failed reviewer, required verifier or arbiter.

## Recommended next actions

Prioritized, global, actionable. The user picks what to fix.

```
1. **[critical]** `ratings-section.tsx:13` — `[...ratings, ...ratings]` double-counts every rating; use `ratings` directly.
2. **[warning]** Extract the duplicated `createGeocoderClient` block into a shared factory.
3. **[warning]** `shelf-recap.tsx:26` — replace hardcoded `'fr-FR'` with the active locale.
4. **[nit]** `loan-details-formatters.ts:42` — omit the separator when the optional region label is absent.
```

**The rendered report is local, and it is NOT the posted review body.** The body posted to the PR is the short subset defined in posting.md §Review body — exhaustive contents (verdict line + counts table + optional `Unverified:` line + mandatory coverage line + off-diff bullets, ≤ ~150 words). Never widen it with report material.

## What NOT to include

- Raw diff blocks — the user already has `git diff`.
- File contents quoted at length — reference `file:line`.
- Praise or filler ("Great PR overall!"). Findings only.
- Speculation about intent. Cite the applicable source and implementation.
- **Internal-report material in anything posted** — intent access, detailed criterion tables, arbitration decisions, "What was verified as safe" lists, tables of dropped/demoted findings (`| Claim | Why it died |`), fan-out leaks ("6/6 reviewers ok", "raised independently by two reviewers", "the verifier disagreed"), and test/typecheck claims ("105 pass / 0 fail" — argus does not run the suite). posting.md §Deny-list rejects these mechanically (real incidents in both projects).
- **Any French in an emitted string** — the report is English too (posting.md §Language); repo/UI strings are quoted verbatim in backticks.
- Recommendations to add new dependencies — flag if a reviewer slipped one in.
- **"Verified as delivered" / "checks out" / "verified clean" lists.** A positive assertion carries the same evidence bar as a finding — either cite the specific `file:line` checks that back it, or say nothing about that area (the coverage line already shows what was reviewed). The July 2026 retro's three worst misses all sat inside areas the summary had explicitly certified clean ("locale typing … check out" while the diff made `locale` optional on a shared contract; "per-item third-party lookup verified clean" while it was a 1→N×2 request amplification). An unverified doubt belongs in one `Unverified:` line, phrased as the concrete in-diff question — never converted into a clean bill of health.

## Footer

```
_Read-only review. To post these inline on the PR, re-run with `--post` (default: all severities, nits included). To apply the fixes, say **« corrige ce qui est pertinent »** (separate step — nits skipped by default)._
```
