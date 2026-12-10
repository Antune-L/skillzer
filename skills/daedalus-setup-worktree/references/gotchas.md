# Gotchas — full failure catalog

Every entry below is a real failure hit in production use of this skill. Read this file
BEFORE generating the script: most entries change what you generate (COPY_PATHS, port
wiring, DB prep), not just how you debug. The template already embodies several of these
(non-interactive preamble, main-checkout die, `.wt-project` identity, locked choose_offset on
final ports, upsert_env newline guard and value-free logging) — keep those parts intact when
filling it.

- **A worktree placed inside ANOTHER repo inherits that repo's `@types` — and can break tsc.**
  `tsc` auto-includes every `node_modules/@types` package found walking UP parent directories.
  Put worktree roots outside any repo with a `node_modules`, and pin `"typeRoots"` to the
  project's own `node_modules/@types` in each package tsconfig (NOT `"types": []`).
- **transcrypt can make `git worktree add` FAIL outright (not just show ciphertext).** Older transcrypt
  (≤2.2.x) embeds a smudge filter that resolves its helper via `$(git rev-parse --git-dir)/crypt` when
  `transcrypt.crypt-dir` is unset. In a LINKED worktree that path is `.git/worktrees/<name>/crypt` (absent),
  so checkout of every `filter=crypt` file (`.env*`, `*.tfvars`) dies with "external filter 'crypt' failed"
  and the whole `git worktree add` aborts — before setup-worktree.sh ever runs. This is a creation-time
  PREREQUISITE the generated script cannot fully self-fix (it runs after checkout). Remedy: pin
  `git config transcrypt.crypt-dir "$(cd "$(git rev-parse --git-common-dir)" && pwd)/crypt"` once in the
  repo (written to the shared config → fixes all worktrees), BEFORE creating worktrees. The script can also
  set it as a self-heal for the NEXT worktree, but the pin must exist before the worktree-creation step
  (plan-feature --worktree/oppenheimer/worktrunk) for the first one to check out at all. Verify in detection step 2
  whenever `.gitattributes` has `filter=crypt`.
- **Vite defaults to port 5173.**
- **Compose can't do arithmetic.**
- **Gitignored GENERATED source dirs 500 the app in a fresh worktree — regenerate them at install,
  and note the dev server caches the failure.** e.g. a gitignored paraglide i18n output dir:
  a fresh worktree lacks it, the Vite SSR entry fails with `ERR_LOAD_URL ./paraglide/server.js`
  and every page 500s while the port happily listens — port checks pass, HTTP checks don't. Add the
  project's codegen (`paraglide:compile`, etc.) right after install. Also: generating the files while the
  dev server runs is NOT enough — Vite's module runner caches the load error; restart the dev server.
- For local HTTP checks, use the URL advertised by each dev server. A dev server such as Vite can listen on `[::1]` only: its `localhost` URL answers while probes forced to `127.0.0.1` are refused. Compare the advertised host and the listener before diagnosing a port collision. Keep PostgreSQL's explicit loopback binding separate.
