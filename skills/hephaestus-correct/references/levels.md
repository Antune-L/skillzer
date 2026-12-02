# Levels, examples and the rule table

Fix each mistake class at the first level that makes it impossible or loud. Lower levels are fallbacks, not companions.

## 1. Architecture

| Mistake class | Structural fix |
| --- | --- |
| Agents append to a growing god file | One directory per feature, discovered by a registry or convention; split the file |
| Two copies of the same list drift apart | One source of truth, the other derived or generated |
| Heavy code imported into a latency-sensitive layer (renderer thread, edge runtime, client bundle) | Separate top-level directories named for the boundary, with imports between them forbidden by a dependency rule |
| A hard-to-use API misused everywhere (React `useEffect`, raw timers, raw SQL) | Wrap it once in a small shared module with a safe API; ban direct use in product code |
| A deprecated helper keeps being copied | Delete it and migrate callers with a codemod (syntax-tree script), not an agent |

## 2. Types

Narrow the type so the bad state cannot be written: discriminated unions instead of optional flags, branded identifiers instead of bare strings, exhaustive `switch` with a `never` check, Zod parsing at boundaries instead of casts.

## 3. Lint or CI check

- Prefer an existing rule of the repo's linter (Oxlint, ESLint, Biome) configured with a custom message before writing a plugin. Check the installed linter's docs for the exact rule name and message option before using it.
- Dependency boundaries: the linter's restricted-imports rule, or the dependency-graph tool the repo already uses.
- A short script in CI (`git grep` with an allowlist) is acceptable when no rule fits; it must print the replacement to use.
- Ratchet for widespread patterns: count occurrences on the base branch and fail only when the change increases the count.

## 4. Test

Only when the user or the repo's rules ask for tests. A behavior test written from the requirement. Delete or fix tests that still pass when the behavior they claim to check breaks, and tests that fail when only internals change.

## 5. Prose

Only for judgment calls (naming taste, product trade-offs). One line, with the reason.

## Rule table

Keep it in the repo's `AGENTS.md`, short, one row per rule:

```markdown
## Enforced rules

| Rule | Enforced by | Since |
| --- | --- | --- |
| No `useEffect` in `apps/*/src` | lint rule `no-restricted-imports` (message names `useSyncedState`) | 2026-12-02, abc1234 |
| Renderer never imports `electron-main/*` | dependency check in `pnpm lint:deps` | 2026-11-20, def5678 |
| Keep empty states actionable | prose (judgment) | 2026-11-02 |
```

The rule names above are illustrations of the format; use the rule actually configured.

## Ledger format (`scan` mode)

```markdown
# Agent ledger

Patterns watched: `setTimeout(` in `apps/web/src`, `as unknown as`, `// workaround`

| Date | Pattern | Location | Excerpt |
| --- | --- | --- | --- |
| 2026-12-02 | `as unknown as` | apps/web/src/api.ts:42 | `return data as unknown as User` |
```
