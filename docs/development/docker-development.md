# Docker Development Environment

## Purpose

The Docker development environment runs the FastAPI backend and a local
PostgreSQL database with Docker Compose. Optional frontend development and
production profiles are also available. It gives every developer the same
runtime without requiring a host Python environment or a separately installed
PostgreSQL server.

This setup runs the FastAPI backend with a local PostgreSQL database and includes
the asynchronous SQLAlchemy engine, a reusable session factory, the FastAPI
database session dependency, and a database readiness endpoint. The backend
defines the implemented `User`, `Role`, `UserRole`, `Organization`, and
`OrganizationMembership` models for the `users`, `roles`, `user_roles`,
`organizations`, and `organization_members` tables, together with reviewed
Alembic migrations. Docker Compose does not apply those migrations automatically
when containers start, and the stack does not add authentication, Redis, or
Celery. `/health` remains a lightweight liveness endpoint, while `/ready` verifies
database connectivity.

An optional pgAdmin service, enabled with the `pgadmin` Compose profile, provides a
browser-based view of the local PostgreSQL database.

## Prerequisites

- Docker Engine with the `docker compose` plugin (Compose v2).
- Ports `8000`, `5432`, `5173`, and `8080` available on the host, unless you
  change `API_PORT`, `POSTGRES_PORT`, `FRONTEND_DEV_PORT`, or `FRONTEND_PORT`
  in `server/.env`. Port `5173` is for frontend development and port `8080` is
  for production frontend serving. pgAdmin additionally uses port `5050` unless
  you change `PGADMIN_PORT`.

Check the installed versions:

```bash
docker --version
docker compose version
```

## Initial environment setup

From the repository root, create the local environment file from the template:

```bash
cp server/.env.example server/.env
```

Open `server/.env` and replace every `CHANGE_ME` value. Do not commit this file;
it is ignored by Git.

Important values:

- `SECRET_KEY` must be at least 32 UTF-8 bytes.
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` configure the
  PostgreSQL container. Compose uses the same values to build the API
  container's `DATABASE_URL`.
- `POSTGRES_PORT` is the PostgreSQL port published on the host at `127.0.0.1`.
- `POSTGRES_CONTAINER_PORT` is the PostgreSQL port inside the container and is
  used in the container's `DATABASE_URL`. The default is `5432`.
- `DATABASE_URL` is the host-side URL used when running the API directly on the
  host. It must use `127.0.0.1` and `POSTGRES_PORT`. It is not the URL used
  inside the API container.
- `DATABASE_SOURCE` selects `local` or `supabase`. The default is `local`.
- `SUPABASE_DATABASE_URL` is required only when `DATABASE_SOURCE=supabase`.
- `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_TIMEOUT`, and `DB_POOL_RECYCLE`
  configure the SQLAlchemy connection pool. Compose forwards them to the API
  container with defaults that match the application.

Do not add a second Docker-specific database URL. Compose supplies the
container's `DATABASE_URL` at runtime.

See [Backend Environment Configuration](environment-configuration.md#database-environments)
for Supabase connection details, direct-versus-pooler guidance, and data-safety
notes.

`POSTGRES_PASSWORD` is inserted directly into the connection URL without URL
encoding. It must contain only URL-unreserved characters:

- uppercase letters: `A-Z`
- lowercase letters: `a-z`
- numbers: `0-9`
- hyphen: `-`
- period: `.`
- underscore: `_`
- tilde: `~`

Do not use other special characters. Percent-encoding is not a workaround with
the current implementation because the PostgreSQL container and the API
connection URL must use the same actual password. If an existing password
contains other characters, replace it with one that uses only the characters
above and update the host-side `DATABASE_URL` to match.

### Updating an existing `server/.env`

Do not overwrite an existing `server/.env`. If it still contains
`DEV_DB_USER`, `DEV_DB_PASSWORD`, or `DEV_DB_NAME`, rename those keys to
`POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`, or add the
`POSTGRES_*` keys with the same credential values. Remove any obsolete
Docker-specific database URL entry if one exists.

Preserve `SECRET_KEY`, `DATABASE_URL`, and unrelated user-specific settings.

## How Compose supplies `DATABASE_URL`

Compose builds the API container's database URL from the PostgreSQL settings
and the internal service address:

```text
postgresql+asyncpg://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:${POSTGRES_CONTAINER_PORT}/${POSTGRES_DB}
```

The API container uses `postgres` because that is the Compose service hostname,
and `${POSTGRES_CONTAINER_PORT}` because that is the port inside the container.
With the default setting, the address is `postgres:5432`.
The application still has only one active database URL; Compose provides the
container-specific local value at runtime. The `DATABASE_URL` in `server/.env`
remains the host-side URL for running the API outside Docker.

When `DATABASE_SOURCE=supabase`, Compose still supplies this local container URL,
but the application selects `SUPABASE_DATABASE_URL` instead. Only one source is
active at a time.

## How Compose supplies pool settings

Compose forwards the SQLAlchemy pool settings into the API container:

| Variable | Default |
| --- | ---: |
| `DB_POOL_SIZE` | `5` |
| `DB_MAX_OVERFLOW` | `10` |
| `DB_POOL_TIMEOUT` | `30` seconds |
| `DB_POOL_RECYCLE` | `1800` seconds |

The defaults in `compose.yaml` match the application defaults. Setting these
variables in `server/.env` changes the values seen by the API container. They
configure the connection pool; they do not verify database connectivity.

## Generating a valid development secret key

Generate a key with Python:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Copy the output into `SECRET_KEY` in `server/.env`. The generated value is
longer than the 32-byte minimum required by the application configuration.

## Starting the services

Start both services in the foreground:

```bash
docker compose --env-file server/.env up --build
```

To run them in the background:

```bash
docker compose --env-file server/.env up --build -d
```

The `api` service waits for PostgreSQL to report a healthy status before it
starts. The API is available at `http://127.0.0.1:8000`.

All Compose commands in this guide use `--env-file server/.env` so Compose
reads the same environment file from the repository root. You can omit the flag
only if the required variables are exported in your shell.

## Frontend Docker profiles

The frontend is available through two opt-in Compose profiles. They use the same
`postgres` and `api` services and default Compose network, and do not change the
default backend-only workflow.

Start the Vite development server with hot module replacement:

```bash
docker compose --env-file server/.env --profile frontend-dev up --build frontend-dev
```

Open `http://127.0.0.1:5173`, or use `FRONTEND_DEV_PORT` from `server/.env`.
Docker development proxies `/api` to `http://api:8000` through the Node-side
`DEV_API_PROXY_TARGET` variable.

Build and serve the production frontend with Nginx:

```bash
docker compose --env-file server/.env --profile frontend up --build -d frontend
```

Open `http://127.0.0.1:8080`, or use `FRONTEND_PORT` from `server/.env`. The
production Nginx server serves the SPA with fallback and static asset caching,
and reverse-proxies `/api` to `http://api:8000` with the prefix stripped.

Both frontend profiles publish container ports on localhost only and wait for the
API health check. See the
[Frontend Docker Environment](../../client/docs/development/frontend-docker-environment.md)
guide for environment variables, rebuild/cleanup commands, behavior details, and
deployment notes.

## Optional pgAdmin browser UI

pgAdmin is available as an optional service behind the `pgadmin` Compose profile.
It uses the official `dpage/pgadmin4` image and stores its own configuration in the
`pgadmin_data` volume.

Set `PGADMIN_DEFAULT_EMAIL` and `PGADMIN_DEFAULT_PASSWORD` in `server/.env` before
enabling pgAdmin. The password is local-only and must never be committed.

Start pgAdmin and its PostgreSQL dependency:

```bash
docker compose --env-file server/.env --profile pgadmin up -d pgadmin
```

To start the full stack with pgAdmin:

```bash
docker compose --env-file server/.env --profile pgadmin up --build -d
```

Open `http://127.0.0.1:5050` in a browser, or use the value of `PGADMIN_PORT`, and
log in with the credentials configured in `server/.env`. The port is bound to
localhost only.

### Registering the M-Entry PostgreSQL server

After logging in, add a new server:

1. Set the server name to `M-Entry Local`.
2. On the Connection tab, set:
   - Host name/address: `postgres`
   - Port: `5432`
   - Maintenance database: the value of `POSTGRES_DB`
   - Username: the value of `POSTGRES_USER`
   - Password: the value of `POSTGRES_PASSWORD`
3. Save the server.

Use `postgres` and `5432` because pgAdmin runs inside the Compose network. The
host-published address `127.0.0.1:${POSTGRES_PORT}` is for host-side tools and is
not the address pgAdmin uses to reach the database.

The `pgadmin_data` volume preserves pgAdmin settings and saved server definitions.
It is separate from the PostgreSQL data volume.

## Database migrations

Alembic is configured in the backend under `server/alembic.ini` and
`server/migrations/`. The migration directory contains the empty baseline
`f9b0b7e24790`, the schema migration `82fa28a30bcf` that creates the five
implemented application tables (`users`, `roles`, `user_roles`, `organizations`,
and `organization_members`), and the role-seed migration `9a8e0b7390e1` that
inserts the four initial system roles. Docker Compose starts PostgreSQL and the
API but does not automatically run Alembic migrations when the containers start:
the Compose configuration has no migration service or API startup hook.

After the local PostgreSQL service is healthy, run the host-side migration
workflow manually from the repository root or `server/` as described in the
[Migration command reference](environment-configuration.md#migration-command-reference).
For a new local database, `alembic upgrade head` applies the full chain and
creates the tables and seeded roles. Review the downgrade guards before running
`alembic downgrade`: the schema downgrade refuses to drop populated application
tables, and the role-seed downgrade refuses to remove canonical roles referenced
by `user_roles`. Host-side commands use the host-accessible database address
from `server/.env` (`127.0.0.1` and `POSTGRES_PORT` for local Docker PostgreSQL),
not the container's `postgres` service hostname. Confirm that `DATABASE_SOURCE`
selects the intended database before applying or downgrading migrations.

## Checking service status, liveness, and readiness

Show the services and their health status:

```bash
docker compose --env-file server/.env ps
```

Both services should eventually report `healthy`:

- PostgreSQL uses `pg_isready` to verify database readiness.
- The API container health check uses `/health` to confirm that the API process
  is responding.

Check API liveness:

```bash
curl http://127.0.0.1:8000/health
```

Expected response:

```json
{"status":"healthy"}
```

`/health` confirms only that the process is running. It does not query
PostgreSQL, so it remains successful during a database outage.

Check API readiness:

```bash
curl -i http://127.0.0.1:8000/ready
```

When PostgreSQL is reachable, the response is HTTP 200:

```json
{"status":"ready","database":"ok"}
```

When the database check fails, the response is HTTP 503:

```json
{"status":"not_ready","database":"unavailable"}
```

`/ready` uses the application's existing asynchronous SQLAlchemy engine to
execute `SELECT 1`. It does not write to the database, and a failure response
does not expose database exceptions, connection URLs, or credentials.

FastAPI itself does not perform a database connectivity check during
application startup. However, Docker Compose currently uses `depends_on` with
the PostgreSQL health condition, so Compose waits for PostgreSQL to become
healthy before starting the API container. These are separate behaviours:
application startup does not run the readiness query, while Compose still gates
container startup on the PostgreSQL health check.

Successful local readiness verification does not establish that Supabase is
reachable. To check Supabase, call `/ready` on an API configured with
`DATABASE_SOURCE=supabase`.

## Viewing logs

Follow API logs:

```bash
docker compose --env-file server/.env logs -f api
```

Follow PostgreSQL logs:

```bash
docker compose --env-file server/.env logs -f postgres
```

Follow both services:

```bash
docker compose --env-file server/.env logs -f
```

## Stopping services

Stop and remove the containers and network while preserving the database
volume:

```bash
docker compose --env-file server/.env down
```

The database data remains in the named volume after this command.

## Rebuilding the API image

Rebuild after changing `server/Dockerfile`, `server/requirements.txt`, or other
files that are copied into the image:

```bash
docker compose --env-file server/.env up --build -d
```

To force a clean recreation of the API container:

```bash
docker compose --env-file server/.env up --build --force-recreate -d
```

Application code under `server/app` is bind-mounted for reload, so normal Python
source changes do not require a rebuild.

## Database persistence

PostgreSQL data is stored in the named volume configured by
`POSTGRES_DATA_VOLUME` in `server/.env`. The volume survives ordinary container
removal and recreation.

List the Docker volume:

```bash
docker volume ls
```

The data remains available after:

```bash
docker compose --env-file server/.env down
docker compose --env-file server/.env up -d
```

## Deliberately resetting the database volume

Warning: the following command permanently deletes the database volume and all
data stored in it:

```bash
docker compose --env-file server/.env down -v
```

Use it only when you intentionally want a clean database. Do not run it if the
volume contains data you need to keep.

## Host versus container database addresses

The same PostgreSQL server has different addresses depending on where the client
runs:

| Client location | Address | Source |
| --- | --- | --- |
| API container | `postgres:${POSTGRES_CONTAINER_PORT}` | Compose-built `DATABASE_URL` |
| Host machine | `127.0.0.1:${POSTGRES_PORT}` | `DATABASE_URL` in `server/.env` |

`localhost` and `127.0.0.1` inside the API container refer to the API container
itself, not the PostgreSQL service. Compose therefore overrides the container's
`DATABASE_URL` with a URL that uses the `postgres` service hostname.

The PostgreSQL host port is published on `127.0.0.1` only. Host tools can use
`127.0.0.1:${POSTGRES_PORT}`, but other machines cannot connect to the database
through the host port.

## Common troubleshooting

### Compose reports a missing environment variable

Run Compose with the environment file:

```bash
docker compose --env-file server/.env up --build
```

Confirm that `server/.env` exists and contains the variables referenced by
`compose.yaml`.

### The API exits because configuration is invalid

Read the API logs:

```bash
docker compose --env-file server/.env logs api
```

Common causes:

- `SECRET_KEY` is shorter than 32 bytes.
- `SECRET_KEY` still contains a `CHANGE_ME` placeholder.
- The Compose-built `DATABASE_URL` is malformed.
- The database password contains characters outside the allowed URL-unreserved
  set.

Do not bypass or weaken the validation in `server/app/core/config.py`.

### The API cannot reach PostgreSQL

Check API readiness, PostgreSQL health, and PostgreSQL logs:

```bash
curl -i http://127.0.0.1:8000/ready
docker compose --env-file server/.env ps
docker compose --env-file server/.env logs postgres
```

An HTTP 503 from `/ready` means the API process is running but the database
connectivity check failed. `/health` may still return HTTP 200 because it does
not query PostgreSQL.

### A host port is already in use

Change `API_PORT`, `POSTGRES_PORT`, `FRONTEND_DEV_PORT`, or `FRONTEND_PORT` in
`server/.env`, then restart the relevant services:

```bash
docker compose --env-file server/.env up -d
```

If you change `POSTGRES_PORT`, also update the port in the host-side
`DATABASE_URL` so host tools connect to the same host port. Leave
`POSTGRES_CONTAINER_PORT` and the container-side URL unchanged; the API still
connects to `postgres:${POSTGRES_CONTAINER_PORT}`.

For example, if host port `5432` is already in use, choose another unused host
port for `POSTGRES_PORT` and update the host-side `DATABASE_URL` to match.

### PostgreSQL is healthy but the API is not ready

Check the API readiness response and logs, then verify the database address seen
by the container. This command prints only the host and port, not the
credentials:

```bash
curl -i http://127.0.0.1:8000/ready
docker compose --env-file server/.env logs api
docker compose --env-file server/.env exec api python -c "import os; from urllib.parse import urlsplit; p = urlsplit(os.environ['DATABASE_URL']); print(f'{p.hostname}:{p.port}')"
```

With the default `POSTGRES_CONTAINER_PORT=5432`, the output should be
`postgres:5432`.

### Dependency changes are not reflected

Rebuild the API image:

```bash
docker compose --env-file server/.env up --build -d
```

### The database contains stale development data

Stop the services and reset the volume only if data loss is acceptable:

```bash
docker compose --env-file server/.env down -v
```
