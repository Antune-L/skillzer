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
- **A reused Compose service that needs an explicit `container_name`** can use a
  `$COMPOSE_PROJECT_NAME` suffix.
- **Compose can't do arithmetic.**
- **A warning-only main-checkout guard can let `pnpm install` churn the main lockfile.**
- **Without the non-interactive preamble, pnpm/npm auth prompts can hang unattended installs.**
  An orchestrator timeout may leave an orphaned child process.
- **A hidden dev-tooling port can surface as `EADDRINUSE` in the second parallel worktree.**
  `@tanstack/devtools-vite`'s `devtools()` starts an event-bus server on a hardcoded `42069`
  (via `@tanstack/devtools-event-bus`). The second parallel worktree
  failed with `EADDRINUSE: :::42069`. The default differs across versions (4206 in 0.8.x): read the
  installed plugin before reserving the port. When a plugin exposes no port option,
  disabling it in the worktree (`enabled: false`) is the fallback.
- **Non-idempotent `create`/`createMany` seeders blow up with Prisma `P2002` (Unique constraint).**
  Symptom: "seeding errors" on the 2nd+ run while the first worktree was fine. Diagnose with
  `docker volume ls --filter name=wt-` (orphan `wt-*_postgres-data` volumes from removed
  worktrees linger and confirm the persistence).
- **An appended env var glues onto a newline-less last line — silently commenting it out.**
  Deceptive symptom: vars appended 2nd/3rd (`BETTER_AUTH_URL`, `PORT`) DO work —
  the first append fixed the trailing newline — so only `FRONTEND_URL` is missing. Downstream that
  surfaces as a CORS failure: the backend serves `Access-Control-Allow-Origin` for the BASE port
  (e.g. `:3000`) and the worktree's frontend (`:3640`) gets blocked on `/api/auth/get-session`.
  If adapting an older in-place-sed-or-append implementation, keep the newline guard in the append branch.
- **The setup script that runs is the BRANCH's copy.** Pipelines (e.g. a local kanban tool) auto-detect
  `setup-worktree.sh` inside the slot worktree, so a ticket branched before a script fix runs the OLD
  script. With older setup scripts, a reused slot can keep the previous branch's seeded DB.
  `migrate deploy` no-ops (migrations already recorded) and the seed crashes on schema drift (e.g.
  `column "approved_at" of relation "booking" does not exist` after a column-rename migration).
  Neither script reaches old branches until dev is merged in; purge leftovers by hand meanwhile
  (`docker volume ls | grep wt-slot`).
- **`tr -c 'a-z0-9' '-'` also converts the trailing NEWLINE of `basename` into a `-`.**
  Command substitution strips trailing newlines, but `tr` has already turned it into a dash.
  `docker compose -p wt-slot-1- down -v` exits 0 on the nonexistent project, nothing is logged,
  and the postgres container + volume leak. An external teardown (orchestrator config) must read the name from
  `.wt-project`, e.g. `docker compose -p "$(sed -n 1p .wt-project)" -f <compose> down -v`.
- **`[ -n "$raw" ] && upsert_env …` silently skips a key that is absent from its SOURCE file — and
  the stale copied `.env.local` wins.** The env-rewrite step reads each key from the PRISTINE
  tracked `.env` before swapping ports; if the key lives only in the gitignored `.env.local` of the
  main checkout (e.g. `DATABASE_URL` for the backend), `read_env` returns empty, the upsert is
  skipped without any log, and the `.env.local` copied verbatim in step 1 keeps the MAIN checkout's
  port/creds. Symptom: `prisma migrate` (database package, whose rewrite reads its own `.env.local`)
  targets the isolated DB while the running backend hits the main DB → P2021 "table does not exist"
  on any model newer than main. Fix: when a key is absent from the tracked `.env`, fall back to
  reading it from the copied `.env.local` (then swap), or `die` loudly — never skip in silence.
- **Gitignored GENERATED source dirs 500 the app in a fresh worktree — regenerate them at install,
  and note the dev server caches the failure.** e.g. `apps/web/src/paraglide` (paraglide i18n output,
  gitignored): a fresh worktree lacks it, the Vite SSR entry fails with `ERR_LOAD_URL ./paraglide/server.js`
  and every page 500s while the port happily listens — port checks pass, HTTP checks don't. Add the
  project's codegen (`paraglide:compile`, etc.) right after install. Also: generating the files while the
  dev server runs is NOT enough — Vite's module runner caches the load error; restart the dev server.
- For local HTTP checks, use the URL advertised by each dev server. A dev server can listen on `[::1]` only: in one observed project, Vite listened on `[::1]` for the two worktree ports, both `localhost` URLs returned 200 and probes forced to `127.0.0.1` were refused. Compare the advertised host and the listener before diagnosing a port collision. Keep PostgreSQL's explicit loopback binding separate.
