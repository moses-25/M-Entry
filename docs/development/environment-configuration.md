# Backend Environment Configuration

This document explains how the M-Entry backend loads configuration from environment
variables during local development and in deployment environments.

## Local setup

From the repository root:

```bash
cp server/.env.example server/.env
```

Then open `server/.env` and replace every `CHANGE_ME` value with local-only
credentials. The local `.env` file is ignored by Git and must never be committed.

Generate a strong `SECRET_KEY` with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

## Where configuration is defined

All backend configuration is centralized in `server/app/core/config.py`. That module
defines the Pydantic `Settings` class and the cached `get_settings()` accessor.

Do not load `.env` or read environment variables in other modules. Application code
should import and use `get_settings()` instead.

### Settings fields

| Environment variable   | Field                    | Required              | Default        |
| ---------------------- | ------------------------ | --------------------- | -------------- |
| `DATABASE_SOURCE`      | `database_source`        | No                    | `local`        |
| `DATABASE_URL`         | `database_url`           | Yes when `local`      | —              |
| `SUPABASE_DATABASE_URL` | `supabase_database_url` | Yes when `supabase`   | —              |
| `SECRET_KEY`           | `secret_key`             | Yes                   | —              |
| `APP_NAME`             | `app_name`               | No                    | `M-Entry API`  |
| `APP_VERSION`          | `app_version`            | No                    | `0.1.0`        |
| `DEBUG`                | `debug`                  | No                    | `false`        |
| `ENVIRONMENT`          | `environment`            | No                    | `development`  |
| `DB_POOL_SIZE`         | `db_pool_size`           | No                    | `5`            |
| `DB_MAX_OVERFLOW`      | `db_max_overflow`        | No                    | `10`           |
| `DB_POOL_TIMEOUT`      | `db_pool_timeout`        | No                    | `30`           |
| `DB_POOL_RECYCLE`      | `db_pool_recycle`        | No                    | `1800`         |
| `CORS_ORIGINS`         | `cors_origins`           | No                    | `http://localhost:5173,http://127.0.0.1:5173` |
| `CORS_ALLOW_METHODS`   | `cors_allow_methods`     | No                    | `GET,POST,PUT,PATCH,DELETE,OPTIONS` |
| `CORS_ALLOW_HEADERS`   | `cors_allow_headers`     | No                    | `Authorization,Content-Type,Accept` |

`DATABASE_SOURCE` selects the active database URL. When it is `local`, `DATABASE_URL`
is required. When it is `supabase`, `SUPABASE_DATABASE_URL` is required and becomes the
active `database_url` value. `SECRET_KEY`, `DATABASE_URL`, and
`SUPABASE_DATABASE_URL` are stored as `SecretStr` values.

The `DB_POOL_*` settings configure the asynchronous SQLAlchemy engine connection pool.
`DB_POOL_TIMEOUT` and `DB_POOL_RECYCLE` are measured in seconds. All pool settings are
validated when settings are loaded.

The `CORS_*` settings are comma-separated environment strings used by FastAPI
`CORSMiddleware`. Origins are trimmed, trailing slashes are removed, and duplicates are
dropped; methods are uppercased; headers are deduplicated case-insensitively. A hosted
frontend on a different origin (such as a Render Static Site) must be listed explicitly
in `CORS_ORIGINS`. Credentials are not enabled by the middleware.

## Database environments

Two PostgreSQL development targets are supported. Only one is active at a time, and
the application never merges or synchronizes their data.

### Local Docker PostgreSQL

- `DATABASE_SOURCE=local` is the default.
- The application uses `DATABASE_URL`.
- Inside Docker Compose, the API receives a container-side URL built from
  `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, and the `postgres` service
  hostname.
- Host-side tools use `127.0.0.1` and `POSTGRES_PORT`.
- See the [Docker Development Environment](docker-development.md) guide for startup,
  shutdown, health checks, and persistence commands.

### Supabase PostgreSQL

- Set `DATABASE_SOURCE=supabase`.
- Set `SUPABASE_DATABASE_URL` to the Supabase PostgreSQL URI.
- `DATABASE_URL` may remain set to the local URL; it is not active while
  `DATABASE_SOURCE=supabase`. For host-side runs, it can be omitted.
- Preferably copy the complete connection string from the Supabase dashboard under
  **Project Settings > Database > Connection string**.
- Use the connection string with `postgresql+asyncpg://`; `postgresql://` is also
  accepted and normalized to `postgresql+asyncpg://` automatically.
- Use the database password, not an API key or service-role key.
- If you manually insert a password containing reserved URL characters, such as
  `@`, `:`, `/`, `?`, or `#`, percent-encode those characters in the URL.
- The local Docker `POSTGRES_PASSWORD` URL-unreserved restriction is specific to
  Compose interpolation and does not apply to Supabase credentials.
- Supabase requires TLS. Use `?ssl=require` (or `?sslmode=require`, which is
  normalized to `ssl=require` for `asyncpg`) unless your connection string already
  supplies equivalent TLS settings.
- Use the host, port, username, and database shown for your Supabase project.

Supabase connection options:

- **Direct connection:** `db.<project-ref>.supabase.co:5432`. This is the direct
  database endpoint and may require IPv6 support.
- **Session pooler:** `<region>.pooler.supabase.com:5432`, with username
  `postgres.<project-ref>`. This is IPv4-friendly and suitable for long-lived
  SQLAlchemy asynchronous connections.
- **Transaction pooler:** port `6543`, intended for short-lived or serverless
  transactions. With `asyncpg`, prepared statement caching must be disabled. It is
  not the default recommendation for this application.

Use the session pooler or direct connection unless deployment requirements
specifically call for transaction pooling.

### Selecting the active database

Edit `server/.env` and set the source:

```dotenv
# Local Docker PostgreSQL
DATABASE_SOURCE=local

# Or Supabase PostgreSQL
DATABASE_SOURCE=supabase
SUPABASE_DATABASE_URL=postgresql+asyncpg://postgres.YOUR_PROJECT_REF:CHANGE_ME_TO_SUPABASE_DB_PASSWORD@YOUR_REGION.pooler.supabase.com:5432/postgres?ssl=require
```

Restart the API process when running it directly on the host, or recreate the API
container when using Compose:

```bash
docker compose --env-file server/.env up -d
```

Under the current Compose configuration:

- Selecting `DATABASE_SOURCE=supabase` changes only the database URL used by the
  application.
- The local PostgreSQL service remains part of the Compose development stack.
- Compose still requires `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`.
- The API still waits for the local PostgreSQL health check before starting.
- Therefore, Supabase mode does not provide a standalone Supabase-only Compose
  startup.

This is an intentional limitation of the current development stack, not a database
selection failure. The API uses only the source selected by `DATABASE_SOURCE` once
it starts.

### Database engine, session factory, and pool settings

The application creates one asynchronous SQLAlchemy engine from the active
`database_url`. Engine construction does not open a database connection, so it is not
a connectivity check. The engine is shared by the application's session factory.

The engine uses:

- `echo=DEBUG`
- `pool_pre_ping=True`
- `pool_size=DB_POOL_SIZE`
- `max_overflow=DB_MAX_OVERFLOW`
- `pool_timeout=DB_POOL_TIMEOUT`
- `pool_recycle=DB_POOL_RECYCLE`

The application also creates a reusable `async_sessionmaker` in
`server/app/db/session.py`, bound to the existing engine. The factory is configured
with `expire_on_commit=False`, retains SQLAlchemy's default autoflush behavior, and
does not configure autocommit. Each call to `async_session_factory()` creates a
separate `AsyncSession`; creating a session does not open a database connection.

The factory does not commit, roll back, or close sessions automatically, and it does
not manage request-scoped sessions.

### FastAPI database session dependency

Endpoints obtain a request-scoped session with `Depends(get_db)`:

```python
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.dependencies import get_db


async def endpoint(db: AsyncSession = Depends(get_db)):
    ...
```

`get_db` is defined in `server/app/db/dependencies.py` and uses the existing
`async_session_factory`. It yields one `AsyncSession` per request and closes it when
the request finishes, including when the endpoint raises an exception. The exception
continues to propagate; the dependency does not swallow it.

Session lifecycle management and transaction management are separate. The dependency
does not explicitly commit or roll back. Closing the session releases its resources;
SQLAlchemy discards any uncommitted transaction as part of that cleanup. Endpoints and
services remain responsible for committing or rolling back explicitly.

FastAPI disposes the engine during application shutdown. The `/health` endpoint remains
a lightweight liveness check and does not query the database.

### Liveness and database readiness

The API exposes two different checks:

- `GET /health` is a liveness check. It confirms that the API process is responding
  and does not query PostgreSQL.
- `GET /ready` is a readiness check. It uses `check_database_connectivity()` in
  `server/app/db/connectivity.py` to execute `SELECT 1` through the existing
  application engine.

The readiness check opens an asynchronous connection from the existing engine and
releases it when the check finishes. It does not create another engine or session
factory, and it does not write to the database.

When PostgreSQL is reachable, `/ready` returns HTTP 200:

```json
{"status": "ready", "database": "ok"}
```

When the database connection or `SELECT 1` execution fails, `/ready` returns HTTP 503:

```json
{"status": "not_ready", "database": "unavailable"}
```

The failure response does not include the database exception, connection URL,
username, password, or other credentials. A temporary database outage does not prevent
the API process from starting; it causes `/ready` to report that the API is not ready.

### Database migrations with Alembic

Alembic configuration lives in `server/alembic.ini`, and the asynchronous
migration environment is in `server/migrations/env.py`. Migration scripts are
stored under `server/migrations/versions/`.

The migration environment imports `Base` through `app.models` and configures
`target_metadata = Base.metadata`. This connects Alembic autogeneration to the
shared SQLAlchemy metadata. Both online and offline contexts also configure
`compare_type=True`, `compare_server_default=False`, and `include_schemas=False`.

#### Alembic configuration

- `server/alembic.ini` sets `script_location = %(here)s/migrations` and
  `prepend_sys_path = %(here)s`. `%(here)s` resolves relative to the configuration
  file, so scripts resolve under `server/migrations/` and backend imports resolve
  from `server/` even when invoked from the repository root with
  `-c server/alembic.ini`.
- `server/migrations/versions/` contains the revision scripts, and
  `server/migrations/env.py` is the migration environment.
- `server/migrations/env.py` obtains the active database URL from
  `get_settings().database_url` through `_get_database_url()`. This is the same
  active URL selected by `DATABASE_SOURCE` for the application. It configures
  Alembic with `target_metadata = Base.metadata`.
- Online migrations create a dedicated asynchronous SQLAlchemy engine with
  `NullPool` for the migration run and dispose it in `finally`. The migration
  environment does not start FastAPI or use the application's shared engine.
- `server/alembic.ini` contains script and logging configuration only. Do not add
  database URLs, usernames, or passwords to it.

#### ORM model organization

`server/app/db/base.py` defines the shared declarative `Base(DeclarativeBase)` and
the `NAMING_CONVENTION` applied to constraint and index names. All ORM models must
inherit from this `Base` so they register with the single shared
`Base.metadata` instance.

`server/app/models/__init__.py` is the explicit model-registration package. It
re-exports `Base` and the five implemented domain models: `User`, `Role`,
`UserRole`, `Organization`, and `OrganizationMembership`. These models define
the `users`, `roles`, `user_roles`, `organizations`, and `organization_members`
tables, which are registered with `Base.metadata` before Alembic runs.

Future model modules must also be imported through
`server/app/models/__init__.py` so their mapped classes are registered with
`Base.metadata` before autogeneration or migrations run. See the
[User and Organization Database Schema](../architecture/user-organization-database-schema.md)
for implemented fields, constraints, indexes, relationships, and migration
safety.

#### Model registration

Model modules must be explicitly imported through `server/app/models/__init__.py`
so their mapped classes register with `Base.metadata` before autogeneration runs.
`server/migrations/env.py` imports `Base` through this package, so importing the
model package applies those explicit registrations. Do not rely on dynamic
filesystem scanning or implicit module discovery. Models that are not imported
through the package are not included in autogeneration.

#### Prerequisites and database target

Migration commands load the same Pydantic `Settings` as the application. Ensure
`server/.env` exists with a valid `SECRET_KEY` and the values needed for the
selected database. Never commit `server/.env`, paste credentials into
`server/alembic.ini`, or print database URLs.

`DATABASE_SOURCE` selects the active `database_url`:

- `local` (default): `DATABASE_URL` is required and active. For host-side commands
  against local Docker PostgreSQL, use the host address `127.0.0.1` and
  `POSTGRES_PORT`. Inside the API container, Compose instead supplies `postgres`
  and `POSTGRES_CONTAINER_PORT`; those container-side addresses do not apply on the
  host.
- `supabase`: `SUPABASE_DATABASE_URL` is required and becomes the active
  `database_url`; `DATABASE_URL` is inactive even if it remains set. Alembic uses
  the same selected URL as the application.

Confirm the active `DATABASE_SOURCE` and intended database before running any
migration command, especially `upgrade` or `downgrade`. Do not run autogeneration
or downgrade commands against a shared or unintended database. See the
[Docker Development Environment](docker-development.md#host-versus-container-database-addresses)
for host and container address details.

#### Inspecting migration state

Run the following from `server/`; repository-root equivalents are in the
[Migration command reference](#migration-command-reference).

```bash
venv/bin/alembic --version
venv/bin/alembic heads
venv/bin/alembic current
venv/bin/alembic history
venv/bin/alembic history --verbose --indicate-current
```

- `--version` checks which Alembic CLI version is installed. It does not validate
  the migration configuration or connect to a database.
- `heads` reads the Alembic configuration and revision scripts to report available
  migration head revisions. It confirms script/config discovery and does not
  connect to the database or apply migrations. With the current history it
  reports `9a8e0b7390e1 (head)`.
- `current` loads the migration environment and application settings, connects to
  the database selected by `DATABASE_SOURCE`, and reports the revision recorded in
  that database. With the current migrations applied it reports
  `9a8e0b7390e1 (head)`; when no revision is applied it reports no current
  revision.
- `history` lists revision scripts in chronological order. The current linear
  chain is `f9b0b7e24790` (empty baseline) → `82fa28a30bcf` (five application
  tables) → `9a8e0b7390e1` (four seeded system roles). The
  `--verbose --indicate-current` form loads the selected database to mark the
  current revision and show additional details; neither form applies migrations.

`alembic check` is not a general configuration-validation command. It compares
autogeneration metadata with the database for pending operations.

#### Autogeneration workflow

1. Implement the intended ORM changes and register the affected models through
   `server/app/models/__init__.py` so they are present in `Base.metadata`.
2. Confirm the active database target and that a controlled development database,
   such as local Docker PostgreSQL, is available. Autogeneration requires an online
   connection to the configured database.
3. Generate a revision from `server/`:

   ```bash
   cd server
   venv/bin/alembic current
   venv/bin/alembic revision --autogenerate -m "describe schema change"
   ```

   Or from the repository root using `-c`:

   ```bash
   server/venv/bin/alembic -c server/alembic.ini current
   server/venv/bin/alembic -c server/alembic.ini revision --autogenerate -m "describe schema change"
   ```

   Autogeneration writes a new revision file under `server/migrations/versions/`
   but does not apply it.

4. Locate the generated revision file from `server/`:

   ```bash
   git status --short migrations/versions
   ```

   From the repository root, use `git status --short server/migrations/versions`.
   New revision files are untracked, so ordinary `git diff` may not show them.
   Open the file identified by status and inspect it directly.

5. Review both `upgrade()` and `downgrade()` and confirm that every operation is
   expected. Check for unintended `drop_table`, `drop_column`, type changes, or
   constraint operations. Correct the migration manually when necessary; do not
   apply an autogenerated migration without review.

6. Only after review, apply the migration using the commands in
   [Applying migrations](#applying-migrations).

The migration environment reuses the existing Pydantic `Settings` from
`server/app/core/config.py`. It reads the active database URL selected by
`DATABASE_SOURCE` (`DATABASE_URL` for `local`, `SUPABASE_DATABASE_URL` for
`supabase`) and creates its own migration engine with `NullPool`. It does not
start FastAPI or use the application's engine module.

Do not add database URLs, usernames, or passwords to `server/alembic.ini`.
Database settings come only from the existing environment configuration.
Migrations also require valid application settings, including `SECRET_KEY`.

#### Applying migrations

Apply all pending migrations up to the current head from `server/`:

```bash
venv/bin/alembic upgrade head
```

On an empty database, `upgrade head` applies the empty baseline
`f9b0b7e24790`, creates the five application tables in `82fa28a30bcf`, and seeds
the four system roles in `9a8e0b7390e1`. The resulting head is the role-seed
revision, and the role-seed upgrade fails if any canonical role already exists at
that point rather than silently skipping it.

Apply migrations up to a specific revision by replacing `<revision-id>` with an
identifier shown by `alembic history` or `alembic heads` (for example,
`82fa28a30bcf` for the schema revision without the role seed):

```bash
venv/bin/alembic upgrade <revision-id>
```

`public.alembic_version` is Alembic's bookkeeping table in the default `public`
schema. It records the revision or revisions applied to the selected database; it
does not hold application data. Do not edit it manually. If the database has no
version table yet, `upgrade head` creates it and records the applied revision.

Docker Compose starts PostgreSQL and the API but does not automatically apply
Alembic migrations: the Compose configuration has no migration service or API
startup hook. Run the documented host-side Alembic workflow separately against the
host-accessible database address. Confirm `DATABASE_SOURCE` and the intended
target before applying any migration.

#### Downgrading migrations

Inspect the migration's `downgrade()` implementation before executing it.
Downgrading can drop tables or columns and cause data loss; review the operations,
confirm the intended database target, and make sure any required backup exists
before running a downgrade.

Revert one revision from the current database state:

```bash
venv/bin/alembic downgrade -1
```

Revert all applied revisions:

```bash
venv/bin/alembic downgrade base
```

On the current head, `downgrade base` is not an unconditional destructive reset:

- The role-seed revision `9a8e0b7390e1` refuses to remove canonical system roles
  if any `user_roles` rows reference them. This prevents assignments from being
  silently deleted through `ON DELETE CASCADE`. It deletes only the four seeded
  canonical roles and preserves other role records.
- The schema revision `82fa28a30bcf` refuses to drop application tables if any of
  the five application tables contains data, and it requires an online database
  connection.
- If those guards allow the downgrade, the schema tables and the baseline
  revision are removed in reverse order. `public.alembic_version` remains as an
  Alembic bookkeeping table.

Run `venv/bin/alembic downgrade base` only when the data-loss and guard
conditions are understood; the guards abort rather than overriding populated
data.

#### Initial schema baseline

The initial migration baseline is revision `f9b0b7e24790` in
`server/migrations/versions/f9b0b7e24790_initial_schema_baseline.py`. It was
generated against the empty local development database when `Base.metadata` had
no registered tables.

The revision is intentionally empty: `down_revision` is `None`, and both
`upgrade()` and `downgrade()` contain only `pass`. It establishes Alembic revision
history and the version table without creating application tables. It is no
longer the head revision.

The current linear migration chain is:

```text
f9b0b7e24790 (empty baseline)
  -> 82fa28a30bcf (users, roles, user_roles, organizations, organization_members)
  -> 9a8e0b7390e1 (seed ADMINISTRATOR, ORGANIZER, ATTENDEE, USHER)
```

`82fa28a30bcf` creates all five tables with their keys, constraints, indexes, and
`ON DELETE CASCADE` foreign keys. Its downgrade refuses to proceed if any of the
five tables contains data. `9a8e0b7390e1` seeds the four canonical roles by name
after checking that none already exists; its downgrade refuses if any canonical
role is referenced by `user_roles` and otherwise deletes only those four seeded
roles.

`tests.test_migrations` verifies the revision graph, the empty baseline, and the
migration guards. Its gated integration suite requires `DATABASE_SOURCE=local`
and a database whose name identifies it as a test database, and it checks schema
lifecycle, seed lifecycle, and the downgrade guards:

```bash
RUN_DATABASE_INTEGRATION_TESTS=1 venv/bin/python -m unittest tests.test_migrations -v
```

#### Autogeneration safety and limitations

Autogeneration is a comparison aid, not a complete schema-change detector.
Table and column renames may be interpreted as drop/add operations. Some
constraint, index, and type changes require manual review or manual migration
code. Server-default comparison is disabled (`compare_server_default=False`),
and only the default schema is compared (`include_schemas=False`).

Unexpected `drop_table`, `drop_column`, type changes, or constraint operations
must be investigated before applying a revision. Developers must not apply an
autogenerated migration automatically.

Only run autogeneration against a controlled development database, such as local
Docker PostgreSQL. Do not run it blindly against shared, Supabase, or production
databases. Tables present in the database but absent from the registered model
metadata can be proposed for removal.

#### Migration command reference

Use the host-side virtual environment. The Docker image installs dependencies
globally and does not create a `venv`; do not copy these `venv/bin/alembic`
commands into a container shell.

From `server/`:

```bash
venv/bin/alembic --version
venv/bin/alembic heads
venv/bin/alembic current
venv/bin/alembic history
venv/bin/alembic history --verbose --indicate-current
venv/bin/alembic revision --autogenerate -m "describe schema change"
venv/bin/alembic upgrade head
venv/bin/alembic upgrade <revision-id>
venv/bin/alembic downgrade -1
venv/bin/alembic downgrade base
git status --short migrations/versions
```

From the repository root:

```bash
server/venv/bin/alembic -c server/alembic.ini --version
server/venv/bin/alembic -c server/alembic.ini heads
server/venv/bin/alembic -c server/alembic.ini current
server/venv/bin/alembic -c server/alembic.ini history
server/venv/bin/alembic -c server/alembic.ini history --verbose --indicate-current
server/venv/bin/alembic -c server/alembic.ini revision --autogenerate -m "describe schema change"
server/venv/bin/alembic -c server/alembic.ini upgrade head
server/venv/bin/alembic -c server/alembic.ini upgrade <revision-id>
server/venv/bin/alembic -c server/alembic.ini downgrade -1
server/venv/bin/alembic -c server/alembic.ini downgrade base
git status --short server/migrations/versions
```

From the repository root, `-c server/alembic.ini` is required because Alembic looks
for `alembic.ini` in the current working directory by default and there is no
root-level Alembic configuration. The `%(here)s` settings in
`server/alembic.ini` then resolve the script directory and import path relative
to that file. From `server/`, Alembic finds the local `alembic.ini` automatically.

Replace `<revision-id>` with a revision identifier shown by `alembic history` or
`alembic heads` before executing. `current` connects to the selected database;
`history --verbose --indicate-current` also loads the selected database to mark
the current revision. Confirm the database target before any apply or downgrade
command.

### Data and credential safety

- Local Docker PostgreSQL and Supabase contain independent data. Changes in one are
  not copied to the other.
- `server/.env` is ignored by Git and must never be committed.
- Do not use a Supabase service-role key as a database password.
- Do not log or report the full `DATABASE_URL` or `SUPABASE_DATABASE_URL`.
- Rotate a database password immediately if it is exposed.

### Verifying database availability

For local Docker PostgreSQL, check the application readiness endpoint:

```bash
curl -i http://127.0.0.1:8000/ready
```

A reachable local database returns HTTP 200 with
`{"status": "ready", "database": "ok"}`. A readiness failure returns HTTP 503 with
`{"status": "not_ready", "database": "unavailable"}`. The endpoint executes `SELECT 1`
through the application engine.

PostgreSQL-level checks remain useful for diagnostics:

```bash
docker compose --env-file server/.env ps
docker compose --env-file server/.env exec -T postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
docker compose --env-file server/.env exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT 1;"'
```

For Supabase, use the Supabase SQL editor or a `psql` client with the standard
`postgresql://` connection URI. Do not paste credentials into shell history. Remote
Supabase connectivity is not verified by the automated test suite because credentials
are intentionally not committed. Calling `/ready` against an API configured with
`DATABASE_SOURCE=supabase` verifies Supabase connectivity. Successful local Docker
verification does not establish that Supabase is reachable.

An optional real-database integration test is skipped by default. From `server/`, run
it only when `server/.env` selects the local database and local Docker PostgreSQL is
available:

```bash
RUN_DATABASE_INTEGRATION_TESTS=1 python -m unittest tests.test_database_integration -v
```

The test uses the application engine to execute a real `SELECT 1`. It does not require
Supabase credentials, and ordinary test runs do not depend on an external database.

The controlled Alembic autogeneration integration test uses the same gate and requires
`DATABASE_SOURCE=local`:

```bash
RUN_DATABASE_INTEGRATION_TESTS=1 python -m unittest tests.test_autogenerate -v
```

That test uses a uniquely named temporary PostgreSQL schema, compares a baseline probe
table with test-only metadata containing an added column, and asserts that the expected
`add_column` operation is detected without unrelated destructive operations. It rolls
back the transaction and drops the temporary schema. It does not modify
`Base.metadata`, generate migration files, or apply migrations.

## Configuration validation

Settings are instantiated when `server/app/main.py` is imported, so invalid configuration
prevents the FastAPI application from starting. Validation errors are raised as
`ConfigurationError` and identify the offending setting without including its value.

Validation rules:

- `DATABASE_SOURCE` must be `local` or `supabase`.
- The active database URL must be present and non-empty. For `local`, this is
  `DATABASE_URL`; for `supabase`, it is `SUPABASE_DATABASE_URL`.
- When `DATABASE_SOURCE=supabase`, `SUPABASE_DATABASE_URL` must be set or startup fails.
- The active database URL must use a lowercase `postgresql+asyncpg://`,
  `postgresql://`, or `postgres://` scheme. Render-style `postgresql://` and
  `postgres://` URLs are normalized to `postgresql+asyncpg://` before validation and
  engine creation. `sslmode` query parameters are normalized to asyncpg's `ssl`
  parameter; if both are present, the explicit `ssl` value wins.
- `DATABASE_URL` must not have leading or trailing whitespace or line breaks.
- `DATABASE_URL` must include a host.
- `DATABASE_URL` must include exactly one database path segment.
- `DATABASE_URL` must not include a fragment. Query parameters, such as
  `?ssl=require` or Render's `?sslmode=require`, are allowed and normalized for
  asyncpg.
- `DATABASE_URL` must not include an explicitly empty port. If a port is present, it
  must be between 1 and 65535.
- IPv6 hosts must be enclosed in brackets, for example
  `postgresql+asyncpg://user:password@[::1]:5432/database`.
- `SECRET_KEY` must be present and non-empty.
- `SECRET_KEY` must not have leading or trailing whitespace, and that whitespace does
  not count toward the minimum length.
- `SECRET_KEY` must be at least 32 UTF-8 bytes long after whitespace validation.
- `APP_NAME` and `APP_VERSION` must not be empty or whitespace-only.
- `ENVIRONMENT` must be one of `development`, `testing`, `staging`, or `production`.
- `DEBUG` must be `false` when `ENVIRONMENT` is `staging` or `production`. It may be
  `true` in `development` and `testing`.
- `DB_POOL_SIZE` must be an integer greater than 0.
- `DB_MAX_OVERFLOW` must be an integer greater than or equal to 0.
- `DB_POOL_TIMEOUT` must be a finite number greater than 0.
- `DB_POOL_RECYCLE` must be an integer greater than 0.
- `CORS_ORIGINS` must contain at least one entry. Each entry must be `*` or an
  `http`/`https` origin with a host and without credentials, path, query, or
  fragment.
- `CORS_ALLOW_METHODS` must contain at least one HTTP method name (uppercase) or
  `*`; `CORS_ALLOW_HEADERS` must contain at least one valid HTTP header name or `*`.
- In `production`, placeholder values are rejected for `SECRET_KEY` and for the
  password in `DATABASE_URL`. Recognized placeholder markers include `CHANGE_ME`,
  `CHANGE-ME`, `CHANGEME`, `REPLACE_ME`, `YOUR_SECRET_HERE`, and `PLACEHOLDER`.
  Database usernames and database names are not scanned for placeholders.

The URL validation rules apply to the active database URL. When Supabase is selected,
configuration errors identify `SUPABASE_DATABASE_URL` as the active variable. Some
lower-level Pydantic field errors may still refer to the internal `database_url` field.

Sanitized `ConfigurationError` messages do not include submitted values. Default
traceback formatting also does not print local variables. However, Python traceback
objects still retain frame-local values, including raw configuration inputs. Error
reporting or logging systems that capture local variables can therefore expose those
values. If such a system is enabled, disable local-variable capture. For a future Sentry
integration, set `include_local_variables=False`. Do not log raw configuration values.

Common failures:

- `SECRET_KEY must be at least 32 bytes long` — generate a new key with the command
  above.
- `SECRET_KEY must not contain leading or trailing whitespace` — remove the padding.
- `APP_NAME must not be empty` / `APP_VERSION must not be empty` — provide non-blank
  values.
- `DATABASE_URL must use the postgresql+asyncpg:// scheme` — use a lowercase
  `postgresql+asyncpg://`, `postgresql://`, or `postgres://` URL. Check for typos or
  uppercase scheme text.
- `DATABASE_URL must not contain leading or trailing whitespace` — remove padding or
  line breaks.
- `DATABASE_URL must not include an empty port` — remove the trailing colon or provide
  a port.
- `DATABASE_URL must include a single database name without additional path segments` —
  remove extra path segments.
- `DATABASE_URL must not include a fragment` — remove the `#...` fragment.
- `DEBUG must be disabled when ENVIRONMENT is staging or production` — set
  `DEBUG=false` or change `ENVIRONMENT`.
- `db_pool_size: Input should be greater than 0` — set `DB_POOL_SIZE` above 0.
- `db_max_overflow: Input should be greater than or equal to 0` — set
  `DB_MAX_OVERFLOW` to 0 or greater.
- `db_pool_timeout` validation errors — set a finite `DB_POOL_TIMEOUT` greater
  than 0 seconds.
- `db_pool_recycle` validation errors — set `DB_POOL_RECYCLE` greater than 0.
- `SECRET_KEY must not use a placeholder value in production` — replace the template
  placeholder with a real secret.
- `DATABASE_URL must not use placeholder credentials in production` — replace the
  placeholder database password.

## Environment file resolution

`server/app/core/config.py` resolves the environment file relative to its own location:

```python
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
```

This resolves to `server/.env` regardless of the current working directory. Running
the server from `server/`, the repository root, or another directory loads the same
file.

## Configuration precedence

When the same setting is available from multiple sources, the highest-priority source
wins:

1. Process or deployment environment variables.
2. Values in `server/.env`.
3. Field defaults in `server/app/core/config.py`.

For example, if `server/.env` contains `APP_NAME="M-Entry API"` but the process
environment sets `APP_NAME="M-Entry Staging"`, the application uses
`M-Entry Staging`.

## Why `extra="ignore"` is used

`server/.env.example` also contains settings for Docker, PostgreSQL, pgAdmin, Redis,
Celery, email, SMS and the frontend. The initial `Settings` model only includes the
application settings above, so `extra="ignore"` allows the shared `.env` file to hold
the remaining keys without raising validation errors. Add fields to `Settings` as the
corresponding modules are implemented.

## Settings caching

`get_settings()` is decorated with `@lru_cache`, so `server/.env` is read once and the
same `Settings` instance is reused for the lifetime of the process. Normal server
startup does not need to clear the cache.

If a test or script changes environment variables after settings have been loaded, clear
the cache before reading again:

```python
from app.core.config import get_settings

get_settings.cache_clear()
settings = get_settings()
```

## Secret handling

`SECRET_KEY` and `DATABASE_URL` are `SecretStr` values. Access the underlying value only
where it is required:

```python
settings.secret_key.get_secret_value()
settings.database_url.get_secret_value()
```

The engine factory reads `database_url` only through `get_secret_value()` and does not
log the URL. Do not log settings or return secrets in API responses. `repr(settings)` and
`model_dump_json()` mask both fields, but avoid dumping configuration unnecessarily.
Sanitized validation errors do not include secret values, and default traceback output
does not print local variables. Traceback objects still retain raw inputs in frame
locals, so error-reporting systems that capture local variables must disable that
behavior; for Sentry, set `include_local_variables=False`. Never place real credentials
in documentation, tests, logs, or error messages.

## Production configuration and security

- Provide configuration through the deployment platform's environment variables.
  `server/.env` is for local development only.
- Set `ENVIRONMENT=production` and `DEBUG=false`. Enabling `DEBUG` in `staging` or
  `production` is rejected at startup because it exposes tracebacks in responses.
- Use a strong, generated `SECRET_KEY` of at least 32 UTF-8 bytes with no leading or
  trailing whitespace.
- Replace all placeholder values. Production rejects `CHANGE_ME`, `CHANGE-ME`,
  `CHANGEME`, `REPLACE_ME`, `YOUR_SECRET_HERE`, and `PLACEHOLDER` markers in
  `SECRET_KEY` and in the password portion of `DATABASE_URL`. Usernames and database
  names are not scanned.
- Set `DATABASE_SOURCE` and provide the matching production database URL. Production
  should use a hosted PostgreSQL database, not the local Docker service.
- Use an active production database URL with a lowercase `postgresql+asyncpg://`,
  `postgresql://`, or `postgres://` scheme, a single database name, no fragment, and no
  leading or trailing whitespace. Render-style `postgresql://` URLs and
  `?sslmode=require` parameters are accepted and adapted for asyncpg.
- Set `CORS_ORIGINS` to the exact production frontend origin(s) when the frontend is
  hosted separately (for example a Render Static Site). See the
  [Manual Render Backend Deployment](../deployment/render-backend-manual.md) guide.
- Never commit `server/.env` or real credentials.

## Verification

From `server/`:

```bash
python -m unittest discover -s tests -t . -v
python -m py_compile app/core/config.py app/db/engine.py app/db/session.py app/db/dependencies.py app/db/connectivity.py app/main.py tests/test_config.py tests/test_engine.py tests/test_session.py tests/test_dependencies.py tests/test_connectivity.py tests/test_cors.py tests/test_startup.py tests/test_database_integration.py
```

The test suite covers configuration loading, precedence, defaults, validation rules,
secret sanitization, Render PostgreSQL URL normalization, CORS parsing and
middleware behavior, engine construction, engine disposal, session factory
configuration and lifecycle, FastAPI database dependency injection and cleanup,
database connectivity checks, readiness responses, liveness independence from the
database, and application startup with valid and invalid configuration.
