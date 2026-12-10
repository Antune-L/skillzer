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
  project's own `node_modules/@types` in each package tsconfig (NOT `"types": []`, which also drops
  the lib additions some `@types` packages bring).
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
- **Compose can't do arithmetic.** Interpolation only substitutes variables, so compute `base + WT_OFFSET`
  in the script and reference only the exported `${PG_PORT}` in the compose file.
- **Gitignored GENERATED source dirs 500 the app in a fresh worktree — regenerate them at install,
  and note the dev server caches the failure.** e.g. a gitignored paraglide i18n output dir:
  a fresh worktree lacks it, the Vite SSR entry fails with `ERR_LOAD_URL ./paraglide/server.js`
  and every page 500s while the port happily listens — port checks pass, HTTP checks don't. Add the
  project's codegen (`paraglide:compile`, etc.) right after install. Also: generating the files while the
  dev server runs is NOT enough — Vite's module runner caches the load error; restart the dev server.
- For local HTTP checks, use the URL advertised by each dev server. A dev server such as Vite can listen on `[::1]` only: its `localhost` URL answers while probes forced to `127.0.0.1` are refused. Compare the advertised host and the listener before diagnosing a port collision. Keep PostgreSQL's explicit loopback binding separate.
- **`prisma migrate reset` refuses to run under an AI agent** (Prisma ORM 6.15.0+, also
  `db push --force-reset`): it detects the agent from env vars and demands
  `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION`, so an unattended setup fails. Reset through
  `teardown-worktree.sh` (`down -v`) and never hardcode the consent variable.
- **A standalone pnpm executable can run scripts with its own Node, not the shell's.** Compare
  `node --version` with `pnpm exec node --version` before diagnosing a native-module ABI error
  (seen on macOS); prepend the intended Node bin directory to `PATH` for the command.
- **`@nestjs/config` `envFilePath: [a, b]` gives the FIRST file precedence**, so list
  `['.env.local', '.env']` for an untracked override to win. A `validate` that parses with Zod strips
  undeclared keys, and ConfigModule exports only the validated object to `process.env`: declare the
  port var in the schema (optional) and read it after `NestFactory.create()`.
- **Bun: a real exported env var beats both `--env-file` and `dotenv.config`** (observed), so exporting
  `DATABASE_URL` in setup protects migrate/seed scripts that hardcode an env file. Bun's script shell
  expands `${VAR:-default}` when it parses the line, so a `--env-file` on the same line cannot feed it;
  nest a second `bun run` for the inner command to see the vars.
- **Compose project name precedence is `-p` > `COMPOSE_PROJECT_NAME` > top-level `name:`.** When all
  worktrees share one stack (isolation by logical database), `unset COMPOSE_PROJECT_NAME` before compose
  calls, else a stray value starts a duplicate stack on the same host ports.
- **`docker compose up --wait` can treat a one-shot init service that exits (e.g. bucket creation) as
  a failure** (observed). For such a stack, drop `--wait` and poll readiness instead (`pg_isready` via
  `docker compose exec -T`).
- **`@tanstack/devtools-vite` starts its event bus with a bare listen, no retry**: two Vite apps in
  the SAME checkout collide on it even without worktrees, so give each app its own base port.
- **A dev proxy that rewrites `Host` keeps the browser's `Origin`** (the frontend's offset port). A
  backend Host/Origin guard that trusts only the default dev origin then answers 403 on mutations while
  reads and WebSockets work. Test same-origin through an allowed origin or the backend-served UI; do not
  weaken the guard for a test port.
- **A copied SQLite database can stay in WAL mode without its `-wal`/`-shm` sidecars**, and a first
  read-only query then fails before any migration runs. Check the copy's journal mode and integrity
  (`PRAGMA integrity_check`), and switch only the copy to a compatible mode (e.g. `DELETE`).
