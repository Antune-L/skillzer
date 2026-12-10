---
name: daedalus-setup-worktree
description: When a fresh git worktree won't run in isolation — makes it runnable with distinct per-worktree ports so several run in parallel without conflict. Triggers — "setup worktree", "rendre le worktree runnable", "isole le worktree", "copie les .env dans le worktree", "ports différents par worktree", "daedalus".
---

# daedalus-setup-worktree

Reuse the project's documented worktree setup when available; otherwise generate a tailored
`setup-worktree.sh` at the root of the target project. When run from a
fresh git worktree, that script makes the worktree runnable in isolation: it copies the
gitignored runtime files that worktrees don't inherit, installs dependencies, and brings up
isolated backing services. A `Dockerfile` for the app itself is generated only on request,
when the worktree must be fully containerized.

## Why this exists

`git worktree add` only checks out tracked files. Everything gitignored — `.env`, secrets,
local config, build caches, `node_modules` — is absent, so a fresh worktree usually can't
run. Multiple worktrees also collide on ports and database state. This skill produces one
reusable, idempotent script that fixes both, so an agent can set up and test a worktree
without touching the main checkout.

## Default model (most robust)

- **App runs on the host**; Docker isolates only backing services (Postgres, Redis…).
- Full app-in-Docker is the **opt-in** path (generate a `Dockerfile`), used when the user
  wants total isolation or the project already containerizes its app.
- Default stack is **Node/TS** — only `assets/Dockerfile.node.template` is bundled. For other
  stacks, write the Dockerfile from scratch using the tables in `references/detection.md`.

### Port isolation is mandatory (the whole point)

Worktrees are meant to run in parallel, so **every port must differ per worktree** — app port
AND each service port. Non-negotiable, even when only one worktree exists today:
- **Allocate a UNIQUE offset per worktree by free-slot search, not by hashing.** A hash of the
  path only gives 90 buckets → birthday collisions are likely (≈50% at ~12 worktrees), and two
  worktrees on the same offset = same ports = the conflict we're avoiding. Instead: reuse the
  worktree's persisted `.wt-offset` if present; else pick the first offset whose ports are free
  (not reserved by a sibling worktree's `.wt-offset`, not currently listening). Hash is only the
  first candidate tried. The template's `choose_offset` does this.
- Compare **final ports** (`base + offset` for every base), not offsets: with different bases two
  distinct offsets can still land on the same port (`3000 + 20 = 3010 + 10`). A re-run keeps its
  persisted offset but still refuses one that overlaps a sibling.
- Simultaneous setups serialize identity and port reservation on one lock per repository
  (`<git-common-dir>/daedalus-setup.lock`, reclaimed when its process died). The template does it.
- Bind each app to `base + WT_OFFSET` and map each service host port to `serviceBase + WT_OFFSET`.
- Isolate Docker state with `COMPOSE_PROJECT_NAME` (separate containers + named volumes). The
  name is claimed once and persisted in `.wt-project` with the branch that owns the data, then read
  back by teardown. Setup refuses a name another worktree claims, Docker resources no worktree
  owns, and a worktree whose recorded branch differs (a reused slot). A worktree set up by an
  older template (`.wt-offset` but no `.wt-project`) keeps its legacy `wt-<dir>` project.
- Persist the chosen offset to `.wt-offset` (add `.wt-offset` and `.wt-project` to `.gitignore`)
  so re-runs are stable and siblings can avoid it. The script prints the resulting ports.

## Composition

Prepare the runtime **right after creating any worktree**, before running/testing it — pair
with worktree creators like `plan-feature --worktree`, `oppenheimer`, or `worktrunk`. This skill only
prepares the setup; it does not create the working checkout.

## Reuse or change the setup

- Read the project's `AGENTS.md` / `CLAUDE.md`, linked runtime notes and launch scripts first. Use the existing startup path, including its proxy and certificates.
- If the setup is already validated and unchanged, check this worktree's configuration, assigned ports, generated dependencies and service connections, then launch it. Do not regenerate setup files or run the two-worktree acceptance test for ordinary reuse.
- Check secondary connections too: audit logs, queues, storage and callbacks can still target shared resources even when the primary database is isolated. Validate configuration without mutating shared resources.
- Before rerunning setup, inspect whether it resets data; preserve an existing working environment when only startup is needed. For new or changed isolation logic, follow the full workflow and step 7.
- Before creating test accounts, check automatic email effects and interception. Obtain the user's approval for email tests, including intercepted ones, unless already authorized.

Read `references/detection.md` for the stack/service/gitignored-file detection tables and
default ports, and `references/gotchas.md` for the full failure catalog — both BEFORE
generating the script.

## Workflow

### 0. Reuse the commit policy
Follow any existing commit instruction. Otherwise leave generated files uncommitted and report
that they must be committed to reach future worktrees. This does not block setup or validation;
step 7 explains how to validate uncommitted setup files.

### 1. Resolve the target & confirm it's a repo
- Target path = the path the user gave, else the current working directory.
- Confirm it is a git repo (`git -C <path> rev-parse --git-dir`). If not, stop and say so —
  the script relies on `git worktree list`.

### 2. Detect the stack, apps, ORM, and secret tooling
- **Package manager + install** from lockfiles/manifests (see `references/detection.md`):
  pnpm/npm/yarn/bun (Node), uv/poetry/pip (Python), go, cargo, etc.
- **Apps (monorepo)** → enumerate the runnable workspaces and the dev port + flag of EACH
  (Next `-p`, Vite `--port`, Expo `--port`, Nest `PORT` env). Every app needs its own offset port.
  Read the `dev` script **and** the framework config, not just the default: the bound port may be a
  **literal `--port N`** (`vite --port 3000`) or set in the **config file** (`vite.config` `server.port`,
  `next.config`) — both ignore env, so override them (CLI `--port` wins over config). **Auxiliary dev
  servers** bundled into `dev` (`dev:email --port 3002`, Storybook) bind their own fixed port with no
  override → they collide across worktrees unless offset or skipped. **Dev-tooling PLUGINS** are
  sneakier still: a Vite/bundler plugin can start a server on a hardcoded port that appears in neither
  the `dev` script nor the config (e.g. `@tanstack/devtools-vite`'s `devtools()` → event-bus on `42069`).
  Static detection often misses these — the step-7 two-worktree test is the backstop; offset via the
  plugin's own option (`devtools({ eventBusConfig: { port: <base+offset> } })`) and add that base to `BASE_PORTS`.
  The default differs across versions (`4206` in 0.8.x): read the installed plugin. With no port
  option, disable the plugin in the worktree (`enabled: false`).
- **ORM** (Prisma/Drizzle/TypeORM) → note generate + migrate + seed commands. A fresh worktree
  gets a fresh DB and must be **migrated AND seeded** every time.
- **Encrypted-env tooling** — two families (see `references/detection.md`): *file-based*
  (`.galacryptrc.json`, `.sops.yaml`, dotenvx → copy the key, then decrypt) and *git-filter-based*
  (transcrypt / git-crypt, signal `filter=crypt` in `.gitattributes` → secrets are tracked and
  auto-decrypted by shared git config; copy nothing, just verify).

### 3. Find gitignored runtime files to copy
- Scan `.gitignore` (and nested ones) plus the well-known list in `references/detection.md`
  (`.env*`, `*.local.*`, service-account JSON, certs, `.npmrc`, `config/local.*`…).
- Keep only paths that **exist in the main checkout** AND are **gitignored** (tracked files
  already come with the worktree — never copy those).
- Exclude heavy regenerable dirs (`node_modules`, `.next`, `dist`, `__pycache__`, `.venv`) —
  reinstall those instead of copying.
- **Encrypted-env projects (file-based)**: copy the decryption key (e.g. `.galacryptkey`) here, then
  *decrypt* in the script rather than copying every plaintext secret. `.env` files NOT managed by the
  tool still need copying.
- **Git-filter projects (transcrypt/git-crypt)**: copy NOTHING — the tracked files decrypt on
  checkout via the shared git config; only *verify* (and re-checkout if still ciphertext).

### 4. Detect backing services
- If a `docker-compose*.yml` exists → reuse its service definitions.
- Else infer from dependencies (pg/`DATABASE_URL`→Postgres, ioredis/redis→Redis,
  mongoose→Mongo, etc. — see `references/detection.md`).
- If none → skip the services section entirely.
- **Check where the DB actually points.** If the env DB host is **remote/shared** (not
  `localhost`/`127.0.0.1`/a compose service name — e.g. a staging host), the project devs against a
  shared DB: don't `migrate`/`seed` it (mutates shared state) and don't assume isolation. Either
  **provision a local isolated DB** (compose + rewrite host→localhost & offset) or **skip + WARN** that
  worktrees share DB state. Decide with the user.

### 5. Detect existing Docker
- `Dockerfile`/`compose` present → **reuse + adapt** (inject `COMPOSE_PROJECT_NAME` + port
  offset; don't regenerate). **Strip any fixed `container_name:`** (and other hardcoded host-unique
  names) when adapting — `COMPOSE_PROJECT_NAME` does NOT override an explicit `container_name`, so two
  worktrees would clash on the same container name. If a name must stay, suffix it with `$COMPOSE_PROJECT_NAME`.
- No Docker present → generate the services compose for detected services; generate an app
  `Dockerfile` only when full app isolation is requested.

### 6. Generate the files
Copy the templates from `assets/` and fill the `{{PLACEHOLDERS}}` / `# CUSTOMIZE` blocks with
the detected specifics — do **not** leave placeholders in the output.
- `assets/setup-worktree.template.sh` → `<project>/setup-worktree.sh`. Fill:
  - `COPY_PATHS` — gitignored runtime files, including the decryption key.
  - `install_deps` — install **+ ORM client generate** (e.g. `&& pnpm prisma generate`).
  - `decrypt_secrets` — the decrypt command, or leave the `:` no-op.
  - `BASE_PORTS` — every base port the worktree binds (apps + services); drives free-slot search.
  - **Port exports** — one per app AND per service, each `base + WT_OFFSET`, bases = `BASE_PORTS`.
  - **Connection-string rewrite** — prefer the project's own script (e.g. `pnpm update:database-url`),
    else `upsert_env` `DATABASE_URL`/`REDIS_URL` with the offset ports. Offsetting a host port
    without this step does nothing — the app keeps dialing the base port. Swap only the port
    substring (sed) when the URL holds real credentials, rather than rebuilding the whole URL.
    A key absent from the tracked `.env` but present in the copied `.env.local` must be read from
    there or `die`: a silently skipped upsert leaves the main checkout's port.
  - **App-to-app URL rewrite** — also rewrite whatever points at a *sibling app's* port, not just
    DB/cache. Usually an env var (`VITE_*_API_URL` / `NEXT_PUBLIC_*_URL` at `localhost:3001`), but it can
    be **hardcoded in tracked source/config** (a `src/environment.ts` constant, a `vite.config` proxy
    `target`). Grep **source + config**, not only env files, for `localhost:<a base port we offset>`;
    add support for an untracked per-worktree override when needed. Keep the offset values in
    that override, not in tracked source/config. Else the frontend hits the base port (another worktree's, or dead).
  - `COMPOSE_FILE` — the worktree compose path (or `""`). A configured path that is missing
    stops the script before any database step.
  - `prepare_db` — ORM **migrate + seed** against the isolated DB. It runs on every setup and
    re-runs keep the data, so the seed must be repeatable (upsert or skip existing rows), else Prisma fails with `P2002`.
  - **Run hints** — how to launch EACH app bound to its offset port.
- `assets/docker-compose.services.template.yml` → `<project>/docker-compose.worktree.yml`
  (only the services actually detected).
- `assets/teardown-worktree.template.sh` → `<project>/teardown-worktree.sh`, with the same
  `COMPOSE_FILE`. It reads `.wt-project`, so it never recomputes the project name; an external
  teardown (orchestrator config) must too: `docker compose -p "$(sed -n 1p .wt-project)" -f <compose> down -v`.
  Once the branch is merged, `./teardown-worktree.sh --remove-merged` also runs
  `git worktree remove` and `git branch -d` from the main checkout; it refuses a dirty worktree,
  keeps a branch Git does not see as merged (squash or rebase merge) and never touches the remote.
- `assets/Dockerfile.node.template` → `<project>/Dockerfile` only when none exists and the user
  wants full isolation, together with `assets/dockerignore.template` → `.dockerignore` at the
  root of the build context. Render `{{WORKSPACE_MANIFEST_COPIES}}` as one
  `COPY --chown=node:node <pkg>/package.json <pkg>/` line per workspace package, plus
  `pnpm-workspace.yaml` and any `patches/` the install reads (empty for a single package). For
  non-Node stacks, write the Dockerfile from scratch via `references/detection.md`.
- `chmod +x setup-worktree.sh teardown-worktree.sh`.
- Add `.wt-offset` and `.wt-project` to the project's `.gitignore` (the script writes them per worktree).

### 7. Validate new or changed isolation with two parallel worktrees
A single worktree passing is **not** enough — fixed-port collisions (a dev-tooling Vite/bundler
plugin or aux server binding a hardcoded port, e.g. TanStack DevTools' `42069`), shared-state
leaks, and `container_name` clashes only surface when TWO run at once. So validate by actually
running two in parallel, not by reasoning about it:

**Launch an independent subagent to execute this acceptance test after the setup changes are ready.**
Give it the repository path, the final setup changes, and the checks below. It must actually run
two worktrees concurrently on distinct ports and return the commands run, selected ports,
HTTP results, collision checks, and applicable state-isolation evidence. Wait for its report
before declaring the setup functional. After any correction, have it rerun the affected checks
with both worktrees running. If delegation or runtime validation is unavailable, report validation
as blocked or incomplete; static inspection alone does not satisfy this requirement.

- `git worktree add` checks out only **committed** files, so a fresh worktree won't contain the
  just-generated `setup-worktree.sh` / compose. Either commit them first, or copy the generated
  files into each test worktree before running.
- Create **two** throwaway worktrees; run `setup-worktree.sh` in each. They must pick distinct
  offsets (check each `.wt-offset`). Compare each worktree's tracked diff with its state before setup and verify that the local override files are ignored by the product's Git configuration.
- Boot **both** apps concurrently. Assert: every port (apps + services + any devtools/plugin
  port) is listening, **zero `EADDRINUSE`**, and each app answers HTTP. Grep both dev logs for
  `EADDRINUSE`/`address already in use` — a dev server that crashed on boot is the tell that a
  fixed port slipped through the offsetting.
- Assert **state isolation**: distinct containers + named volumes; write a marker row in DB A and
  confirm it's absent in DB B; confirm each DB was independently migrated + seeded.
- Assert **re-run safety**: rerun setup in worktree A; the marker row must still be there and
  the seed must not fail on existing rows.
- **Tear everything down**: kill the dev servers, run `./teardown-worktree.sh` in each worktree,
  `git worktree remove --force`, delete the test branches; confirm no leftover
  containers/volumes.
- For a no-service single-app project, omit only the inapplicable service and database checks;
  the subagent must still run both apps on different ports and verify HTTP responses.
  The script HARD-ABORTS (`die`) in the MAIN checkout — it only runs from a linked worktree; a
  warning-only guard would let `pnpm install` churn the main lockfile.

### 8. Apply the commit decision & report
- Follow the step-0 commit instruction. Report the runtime outcome, relevant validation and any blocker; provide verified launch commands only when useful to the user.
- For setup changes, summarize the two-worktree validation or its limits. For ordinary reuse, report only the checks relevant to the current worktree.

## Bundled resources
- `references/detection.md` — stack/package-manager/service detection + gitignored-file
  patterns + default ports.
- `references/gotchas.md` — the full failure catalog (incidents with symptoms and
  fixes). **Read it before generating** — most entries change what you generate.
- `assets/setup-worktree.template.sh` — the base script (copy → install → identity and ports →
  isolated services → database).
- `assets/teardown-worktree.template.sh` — explicit reset of the project recorded in `.wt-project`; `--remove-merged` also removes the merged worktree and its local branch.
- `assets/docker-compose.services.template.yml` — services-only compose with offset host ports
  and healthchecks that `up --wait` relies on.
- `assets/Dockerfile.node.template` — app image for the full-isolation opt-in (Node/TS, non-root).
- `assets/dockerignore.template` — build-context exclusions shipped with that Dockerfile.

## Gotchas (summary — full detail in `references/gotchas.md`)

The template already embodies several hard-won fixes (non-interactive preamble, main-checkout
`die` guard, persisted `.wt-project` identity, locked `choose_offset` on final ports, `upsert_env`
newline guard, value-free logging and permission-preserving rewrite) — keep those intact when
filling it. Beyond that, the rules that most often bite:

- See the [catalogue](references/gotchas.md) before creating a worktree that uses transcrypt.
