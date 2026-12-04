# Detection reference

Tables for generating a project-specific `setup-worktree.sh`. Match top-down; first hit wins.

## Stack / package manager / install command

| Signal (file at root or workspace) | Stack  | Install command                          | Lockfile to COPY in Dockerfile |
|------------------------------------|--------|------------------------------------------|--------------------------------|
| `pnpm-lock.yaml`                   | Node   | `pnpm install --frozen-lockfile`         | `pnpm-lock.yaml`               |
| `yarn.lock`                        | Node   | `yarn install --immutable`               | `yarn.lock`                    |
| `bun.lockb`                        | Node   | `bun install`                            | `bun.lockb`                    |
| `package-lock.json`                | Node   | `npm ci`                                 | `package-lock.json`            |
| `package.json` (no lock)           | Node   | `npm install`                            | —                              |
| `uv.lock`                          | Python | `uv sync`                                | `uv.lock pyproject.toml`       |
| `poetry.lock`                      | Python | `poetry install`                         | `poetry.lock pyproject.toml`   |
| `requirements.txt`                 | Python | `pip install -r requirements.txt`        | `requirements.txt`             |
| `Pipfile.lock`                     | Python | `pipenv install --dev`                   | `Pipfile Pipfile.lock`         |
| `go.mod`                           | Go     | `go mod download`                        | `go.mod go.sum`                |
| `Cargo.toml`                       | Rust   | `cargo fetch`                            | `Cargo.toml Cargo.lock`        |
| `Gemfile`                          | Ruby   | `bundle install`                         | `Gemfile Gemfile.lock`         |
| `composer.json`                    | PHP    | `composer install`                       | `composer.json composer.lock`  |

- **Monorepos**: detect workspaces (`pnpm-workspace.yaml`, `workspaces` in `package.json`,
  `turbo.json`, `nx.json`) and run the install once at the root (workspace managers handle the
  rest). Emit per-package build/codegen steps only if the project requires them (e.g. Prisma
  `prisma generate`, protobuf, `turbo run build`).
- Add post-install codegen the project clearly needs: `prisma generate`, `drizzle-kit`,
  `graphql-codegen`, `./manage.py migrate` (only against the isolated DB, never a shared one).

## Gitignored runtime files to copy

Copy a path only if it is **gitignored** AND **present in the main checkout**. Scan `.gitignore`
(root + nested) and also probe these common names:

```
.env  .env.local  .env.development  .env.development.local  .env.*.local
.envrc  .env.test.local
config/local.*  config/*.local.{json,yaml,yml,toml}
*.local.{json,yaml,yml,toml}
**/serviceAccount*.json  **/gcp-*.json  **/firebase-*.json
*.pem  *.key  *.crt  certs/**
.npmrc  .yarnrc.yml (when it holds auth tokens)
.dev.vars            # Cloudflare Workers
secrets/**  .secrets/**
```

**Never copy** (reinstall/regenerate instead): `node_modules`, `.pnpm-store`, `.venv`, `venv`,
`__pycache__`, `.next`, `.nuxt`, `dist`, `build`, `target`, `.turbo`, `coverage`, `.cache`.

## Service inference (when no docker-compose exists)

Infer backing services from dependencies / env var names:

| Dependency / signal                                   | Service   | Image           | Container port | Default host var |
|-------------------------------------------------------|-----------|-----------------|----------------|------------------|
| `pg`, `postgres`, `prisma` (postgres), `DATABASE_URL=postgres` | Postgres  | `postgres:16`   | 5432           | `PG_PORT`        |
| `mysql`, `mysql2`, `DATABASE_URL=mysql`               | MySQL     | `mysql:8`       | 3306           | `MYSQL_PORT`     |
| `ioredis`, `redis`, `REDIS_URL`                       | Redis     | `redis:7`       | 6379           | `REDIS_PORT`     |
| `mongoose`, `mongodb`, `MONGO_URL`                    | MongoDB   | `mongo:7`       | 27017          | `MONGO_PORT`     |
| `amqplib`, `RABBITMQ_URL`                             | RabbitMQ  | `rabbitmq:3`    | 5672           | `RABBITMQ_PORT`  |
| `@elastic/elasticsearch`, `ELASTIC*`                  | Elastic   | `elasticsearch:8` | 9200         | `ES_PORT`        |
| `minio`, S3-compatible local                          | MinIO     | `minio/minio`   | 9000           | `MINIO_PORT`     |

For each service: in `setup-worktree.sh` export the host port as `<default> + WT_OFFSET`
(e.g. `export PG_PORT=$((5432 + WT_OFFSET))`), and reference `${PG_PORT}` in the compose host
mapping. Use a **named volume** so `COMPOSE_PROJECT_NAME` isolates data per worktree.

**Reusing an existing compose:** make the host port a var bound to loopback (`"127.0.0.1:${PG_PORT:-5432}:5432"`) and **strip any
fixed `container_name:`** — `COMPOSE_PROJECT_NAME` auto-names containers/volumes per worktree, but an
explicit `container_name` is global and makes the second worktree fail with "name already in use".

**Remote/shared DB (no local service):** inspect the env DB host. If it's **not** `localhost`/`127.0.0.1`/
a compose service name (e.g. a staging RDS host, `PG_DB_NAME=staging`), the project devs against a shared
remote DB — there is no local service to offset. Two options, decide with the user:
- **Provision a local isolated DB** (recommended for true isolation): add a Postgres service to the
  worktree compose, and rewrite the copied env's host→`localhost` + port→`${PG_PORT}` (+ local creds, and
  flip any `DRIVE_DISK`/storage to local so you don't mutate shared buckets), then migrate+seed locally.
- **Keep the shared remote DB:** offset only the app ports, run **no** migrate/seed, and WARN that
  worktrees share DB state (OK to read/test UI, risky if one migrates).

### Connection-string rewrite (mandatory after offsetting)

The app dials the port written in its env, not the compose mapping. After offsetting, rewrite:

| Var | New value |
|-----|-----------|
| `DATABASE_URL` | `postgresql://<user>:<pw>@localhost:${PG_PORT}/<db>` |
| `REDIS_URL`    | `redis://localhost:${REDIS_PORT}` |
| `MONGO_URL`    | `mongodb://localhost:${MONGO_PORT}/<db>` |

Reuse a product script if it writes the URL only to a Git-ignored override; find one by grepping
`package.json` scripts for `database-url` / `db-url` and looking for `tools/*db-url*` before
hand-rolling a URL rewrite. Otherwise use
`upsert_env "$WORKTREE_DIR/.env.local" DATABASE_URL "…:${PG_PORT}/…"`. If the URL contains
credentials, carry forward its existing value and replace only the port. Verify that the app
loads the local override before it connects.

### App-to-app URL rewrite (sibling app ports, not just services)

A frontend that calls a backend reads its URL from env, so offsetting the backend's port without
rewriting that URL points the frontend at the base port (another worktree's backend, or nothing).
Rewrite any env var holding `localhost:<a base port we offset>`:

| Var pattern | Example | New value |
|-------------|---------|-----------|
| `VITE_*_API_URL`, `VITE_*_URL`     | `VITE_BACKEND_API_URL=http://localhost:3001` | `http://localhost:${API_PORT}` |
| `NEXT_PUBLIC_*_URL`, `*_BASE_URL`  | `NEXT_PUBLIC_API_URL=http://localhost:3333`  | `http://localhost:${API_PORT}` |
| any `*_URL` / `*_HOST` at `localhost:<base>` | auth/callback URLs at the backend port | the offset app port |

Search env files and tracked source and configuration for `localhost:<base>` and
`127.0.0.1:<base>`. A URL in a source constant or dev-server proxy needs a one-time product
change to read an override, with the usual value as its fallback. After that, the setup script
writes only the offset value to a Git-ignored file the product loads, such as
`apps/web/.env.local`. Apply the override before starting the app.

| Location | Example | Rewrite |
|----------|---------|---------|
| env file | `VITE_API_URL=http://localhost:3001` | `upsert_env` into the untracked `.env.local`, or sed port-swap there |
| source constant | `src/environment.ts` → `apiUrl: 'http://127.0.0.1:3333'` | one-time committed wiring that reads an env var, then `upsert_env` into `.env.local` |
| dev-server config | `vite.config` proxy `target: 'http://127.0.0.1:3333'` | same: read the target from env, override it in `.env.local` |

Prefer the untracked override: an in-place edit of a tracked file leaves the worktree permanently
dirty and blocks clean-tree gates. Use `sed -i.bak` on a tracked file only
as a last resort when the value cannot come from env, and never commit that diff. These values often
build into the client bundle at dev/build start, so they must be correct before the app's dev server boots.

## ORM detection — migrate + seed every new worktree

A fresh worktree has an empty DB (new named volume); a re-run keeps its data. Detect the ORM and run
generate (at install) then migrate + seed (after services are up) on every setup, with a repeatable
seed (upsert / skip existing rows). **⚠️ Only against a LOCAL isolated DB** — if the env DB host
is remote/shared (see "Remote/shared DB" above), do NOT migrate/seed; you'd corrupt shared data.

| Signal | Generate | Migrate | Seed |
|--------|----------|---------|------|
| `prisma/schema.prisma`, `@prisma/client` | `prisma generate` | `prisma migrate deploy` (or `db push`) | a `prisma:seed*` script / `prisma db seed` |
| `drizzle.config.*`, `drizzle-orm` | — | `drizzle-kit migrate` | a `db:seed` script |
| TypeORM (`data-source.ts`) | — | `typeorm migration:run` | project seed script |
| AdonisJS Lucid (`@adonisjs/lucid`, `node ace`) | — | `node ace migration:run --force` | `node ace db:seed` |

Find the real seed command in `package.json` scripts (often several `*:seed*` variants) — pick the
base one unless the user names another.

## Encrypted-env tooling — two families

**A. File-based (copy key in step 1, then decrypt after install):**

| Signal | Key file (copy) | Decrypt command |
|--------|-----------------|-----------------|
| `.galacryptrc.json`, `@galadrim/galacrypt` | `.galacryptkey` | `pnpm galacrypt use` (regenerates listed outputs) |
| `.sops.yaml` / `.sops/` | age/gpg key (per sops config) | `sops -d <file>` per managed file |
| dotenvx (`.env.vault` / `DOTENV_KEY`) | `.env.keys` | `dotenvx decrypt` |

Encrypted sources (`*.galacrypt`, `*.enc`) are committed → already in the worktree; only the
**key** is gitignored. Plain `.env` files NOT in the tool's manifest still need copying.

**B. Git-filter-based (transparent — tracked, auto-decrypted by git; nothing to copy):**

| Signal | Behaviour |
|--------|-----------|
| **transcrypt** — `.gitattributes` has `filter=crypt diff=crypt`; `git config transcrypt.version` set | secrets are tracked & decrypted by the smudge filter on checkout |
| **git-crypt** — `.gitattributes` has `filter=git-crypt diff=git-crypt`; `.git-crypt/` dir | same model (filter-based) |

Config (cipher, password, filter defs) lives in `.git/config`, which worktrees **share** → files
normally arrive **already decrypted**, so copy NOTHING and decrypt NOTHING. The skill's job is to
**verify**: if a managed file is still ciphertext (older transcrypt, or worktree predating init),
re-run the smudge filter — `git -C <worktree> checkout --force -- <paths>` (safe: a fresh worktree
has no local edits), or `transcrypt --force`. Never add these tracked files to `COPY_PATHS`.

## Monorepo: one offset port per app

`turbo dev` / parallel app dev servers each bind their own port, so EACH needs `base + WT_OFFSET`
applied via its own flag:

| App framework | Apply offset via |
|---------------|------------------|
| Next.js | `next dev -p $PORT` |
| Vite    | `vite --port $PORT` (or `server.port`) |
| Expo / Metro | `expo start --port $PORT` |
| NestJS / Express | `PORT` env var read at boot |

Enumerate workspaces (`pnpm-workspace.yaml`, `workspaces`), read each app's `dev` script for its
base port, and export one var per app (`WEB_PORT`, `API_PORT`, …).

**Read the literal `dev` script AND the framework config, not just the default.** The bound port can be
a baked-in `--port N` (`vite --port 3000`) *or* set in the **config file** (`vite.config` `server.port`,
`next.config`) — both ignore env; append `--port $WEB_PORT` (last flag wins, overrides config too) or
edit the config. **Auxiliary dev servers** folded into one command (`turbo run dev dev:email`,
`email dev --port 3002`, Storybook) bind their own fixed port with no override → offset them too, or run
apps individually rather than via one umbrella `pnpm dev`.

## App run / dev commands (for "how to run" hints + Dockerfile CMD)

| Stack  | Typical dev command                         | Typical test command       |
|--------|---------------------------------------------|----------------------------|
| Node   | `pnpm dev` / `npm run dev`                   | `pnpm test` / `npm test`   |
| Next   | `next dev -p $PORT`                          | `vitest` / `jest`          |
| Python | `uvicorn app:app --port $PORT` / `flask run`| `pytest`                   |
| Django | `./manage.py runserver 0.0.0.0:$PORT`       | `./manage.py test`         |
| Go     | `go run ./...`                              | `go test ./...`            |

Read the project's `package.json` `scripts` / Makefile / `pyproject` to use the real commands
rather than these generic guesses.

## Default app ports (for the run hint)

`3000` Node/Next · `8000` Django/FastAPI · `5000` Flask · `8080` generic. The script prints the
offset port: `app port = base + WT_OFFSET`.
