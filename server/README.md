# M-Entry Backend

M-Entry is a web-based event ticketing and management platform for event organisers, attendees, and entry staff.

The backend is the FastAPI service for M-Entry. Its current responsibilities on `main` are:

- Loading and validating typed application settings from `server/.env` and process environment variables.
- Providing an asynchronous SQLAlchemy engine, session factory, FastAPI session dependency, and database connectivity check against PostgreSQL.
- Defining and migrating the initial identity and organization schema: `User`, `Role`, `UserRole`, `Organization`, and `OrganizationMembership`.
- Serving application liveness and database-readiness endpoints.
- Providing the local Docker Compose stack for PostgreSQL, the API, and optional pgAdmin/frontend profiles.

> **Current implementation boundary:** the FastAPI application currently defines only `GET /`, `GET /health`, and `GET /ready`. Authentication, authorization, user/organization/event/ticket-tier/order/payment/ticket/check-in APIs, Redis, Celery, email/SMS delivery, and payment providers are **not** implemented. Frontend feature workflows remain mock-backed unless a contract is listed in [FastAPI Integration Status](../docs/development/fastapi-integration-status.md).

## Table of Contents

- [Technology Stack](#technology-stack)
- [Prerequisites](#prerequisites)
- [Local Development Setup](#local-development-setup)
- [Running With Docker](#running-with-docker)
- [Database and Migrations](#database-and-migrations)
- [API Documentation](#api-documentation)
- [Backend Architecture](#backend-architecture)
- [Environment Variables](#environment-variables)
- [Root-Level Developer Workflow](#root-level-developer-workflow)
- [Troubleshooting](#troubleshooting)
- [Additional Documentation](#additional-documentation)

## Technology Stack

Versions below are pinned in `server/requirements.txt` or defined by the Docker/CI configuration.

| Area | Implemented technology |
| --- | --- |
| Language | Python `3.12` (`server/Dockerfile` uses `python:3.12-slim`; CI uses Python 3.12) |
| Web framework | FastAPI `0.165.0` (Starlette `1.10.0`) |
| ASGI server | Uvicorn `0.55.0` (`uvloop`, `httptools`, `watchfiles` installed) |
| Configuration | Pydantic `2.14.4` and `pydantic-settings` `2.16.3` |
| Database driver | PostgreSQL with `asyncpg` `0.32.0` |
| ORM | SQLAlchemy `[asyncio]` `2.1.9` using async engine/session APIs |
| Migrations | Alembic `1.20.1` with an async migration environment |
| Default database container | PostgreSQL `16` (`postgres:16` in `compose.yaml`) |
| Testing | Python standard library `unittest`; optional real-database integration tests gated by `RUN_DATABASE_INTEGRATION_TESTS` |
| Containers | `server/Dockerfile`, `server/.dockerignore`, root `compose.yaml` |

Important scope notes:

- **Redis and Celery are not implemented.** `server/requirements.txt` has no Redis or Celery packages, `compose.yaml` has no Redis or Celery services, and no application code uses them. The Redis/Celery variables in `server/.env.example` are reserved template settings.
- **Resend, Twilio, and mail/SMS delivery are not implemented.** Their variables are reserved template settings.
- **Authentication is not implemented.** `passlib`, `argon2-cffi`, `PyJWT`, and `email-validator` appear in `requirements.txt`, but there is no registration, login, password hashing, JWT, cookie, session, or authorization code in `server/app`.
- **CORS middleware is implemented.** `server/app/main.py` adds `CORSMiddleware` configured by `CORS_ORIGINS`, `CORS_ALLOW_METHODS`, and `CORS_ALLOW_HEADERS`; `allow_credentials` is disabled. Production frontend origins must be configured explicitly.
- **Supabase PostgreSQL is supported as a database URL choice** through `DATABASE_SOURCE=supabase` and `SUPABASE_DATABASE_URL` using the same async SQLAlchemy/asyncpg stack. There is no Supabase SDK or separate Supabase integration code.
- **No backend linter or formatter is configured.** CI runs the `unittest` suite only; there is no Ruff, Flake8, Black, Mypy, or project lint script in the repository.

## Prerequisites

- **Python 3.12** with `venv` and `pip` for local development.
- **PostgreSQL 16** (or a compatible PostgreSQL server) when running the API against a local database. Docker Compose can provide it.
- **Git** for cloning and branch management.
- **Docker Engine and Docker Compose v2** for the Docker workflow in [Running With Docker](#running-with-docker).
- **Redis is not required** for the currently implemented application; there are no Redis or Celery services.

Check your versions:

```bash
python3 --version
python3 -m venv --help >/dev/null && echo "venv available"
git --version
docker --version
docker compose version
```

## Local Development Setup

Run commands from `server/` unless stated otherwise. The existing documented convention uses a virtual environment at `server/venv`, but any Python 3.12 virtual environment works.

### 1. Clone the repository and enter `server/`

This repository contains the backend in `server/` alongside the frontend in `client/`:

```bash
git clone https://github.com/moses-25/M-Entry.git
cd M-Entry/server
```

### 2. Create and activate a virtual environment

```bash
python3 -m venv venv
source venv/bin/activate
```

On Windows PowerShell, activate with `venv\Scripts\Activate.ps1`. The remaining commands in this section assume the virtual environment is active; alternatively use `venv/bin/python` and `venv/bin/alembic` explicitly.

### 3. Install dependencies

```bash
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Configure environment variables

```bash
cp .env.example .env
```

Open `server/.env` and replace every `CHANGE_ME` value with local-only credentials. `server/.env` is ignored by Git and must never be committed.

Generate a strong `SECRET_KEY` (minimum 32 UTF-8 bytes, no leading/trailing whitespace):

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

For local development against PostgreSQL, set at minimum:

- `DATABASE_SOURCE=local`
- `DATABASE_URL=postgresql+asyncpg://<user>:<password>@127.0.0.1:<POSTGRES_PORT>/<database>` (host-side URL)
- `SECRET_KEY=<generated value>`
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` if using the Compose PostgreSQL service

The active database URL may use `postgresql+asyncpg://`, `postgresql://`, or `postgres://`; Render-style `postgresql://` URLs are normalized to `postgresql+asyncpg://` for SQLAlchemy/asyncpg. The Compose-local PostgreSQL container's password must contain only URL-unreserved characters (`A-Z`, `a-z`, `0-9`, `-`, `.`, `_`, `~`) because Compose inserts it into the container `DATABASE_URL` without URL encoding. See [Backend Environment Configuration](../docs/development/environment-configuration.md) for the complete validation rules and Supabase connection guidance.

### 5. Prepare a local PostgreSQL database and run migrations

If you use Docker Compose for PostgreSQL only, from the repository root:

```bash
docker compose --env-file server/.env up -d postgres
```

Wait for PostgreSQL to become healthy (`docker compose --env-file server/.env ps`), then run migrations from `server/` with the virtual environment active:

```bash
alembic current
alembic upgrade head
```

If no migration has been applied yet, `alembic upgrade head` creates the five application tables and seeds the initial system roles. Compose does not run migrations automatically. For the full migration workflow and safety rules, see [Database and Migrations](#database-and-migrations). Do not run migrations against a shared, unintended, or production database; confirm `DATABASE_SOURCE` first.

### 6. Start the FastAPI development server

From `server/` with the virtual environment active:

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

The API is available at `http://127.0.0.1:8000`. Verify liveness and readiness:

```bash
curl http://127.0.0.1:8000/health
curl -i http://127.0.0.1:8000/ready
curl http://127.0.0.1:8000/
```

Invalid or missing configuration raises `ConfigurationError` during application import, so the server fails fast at startup with a sanitized message identifying the offending setting.

### 7. Run tests and available quality checks

Run the test suite from `server/` with the virtual environment active:

```bash
python -m unittest discover -s tests -t . -v
```

Or explicitly:

```bash
venv/bin/python -m unittest discover -s tests -t . -v
```

The test suite covers configuration loading/precedence/validation, secret sanitization, async engine construction/disposal, session factory configuration, FastAPI database dependency lifecycle, database connectivity/readiness behavior, startup validation, model definitions/relationships/constraints/reactivation, and migration definitions/guards. Ordinary test runs do not require an external database.

Optional real-database integration tests are skipped unless `RUN_DATABASE_INTEGRATION_TESTS=1` and `server/.env` selects `DATABASE_SOURCE=local` with a test database whose name identifies it as a test database:

```bash
# Real SELECT 1 connectivity check
RUN_DATABASE_INTEGRATION_TESTS=1 venv/bin/python -m unittest tests.test_database_integration -v

# Controlled Alembic autogeneration check
RUN_DATABASE_INTEGRATION_TESTS=1 venv/bin/python -m unittest tests.test_autogenerate -v

# Migration schema/seed lifecycle and downgrade guards
RUN_DATABASE_INTEGRATION_TESTS=1 venv/bin/python -m unittest tests.test_migrations -v
```

There is no backend lint/format/type-check command or configuration in the repository. The existing CI workflow in `.github/workflows/backend-ci.yml` runs `python -m unittest discover -s tests -t . -v` against a PostgreSQL `16` service; it does not build/publish Docker images or deploy the backend.

A basic syntax check, as documented in the environment guide, can be run with `python -m py_compile` against modified modules, for example:

```bash
python -m py_compile app/main.py app/core/config.py
```

This is not a substitute for a linter; the project does not currently configure one.

## Running With Docker

The backend Docker workflow uses `server/Dockerfile` and the root `compose.yaml`.

### Backend Dockerfile

`server/Dockerfile`:

- Uses `python:3.12-slim`.
- Sets `PYTHONDONTWRITEBYTECODE=1`, `PYTHONUNBUFFERED=1`, and `PIP_DISABLE_PIP_VERSION_CHECK=1`.
- Sets `WORKDIR /app`.
- Copies `requirements.txt` and installs dependencies with `pip install --no-cache-dir -r requirements.txt`.
- Copies the server source into the image and runs as non-root user `app`.
- Exposes port `8000` and defines a `/health` health check.
- Provides a `development` target that starts `uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload` (used by `compose.yaml`).
- Provides the default `production` target that starts `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}` without reload; `PORT` defaults to `8000` and can be supplied by the hosting platform.

`server/.dockerignore` excludes local env files, virtual environments, Python caches, test caches, logs, VCS/editor files, and Docker metadata.

### Compose services

| Service | Profile | Purpose | Ports / health | Dependencies / notes |
| --- | --- | --- | --- | --- |
| `postgres` | Default | Local PostgreSQL 16 database | Host `127.0.0.1:${POSTGRES_PORT:-5432}` → container `5432`; health check `pg_isready` | Named volume `postgres_data`; requires `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`; runs with UTC timezone settings. |
| `api` | Default | FastAPI backend container | Host `127.0.0.1:${API_PORT:-8000}` → container `8000`; health check requests `http://127.0.0.1:8000/health` with Python `urllib` | Builds `./server`, waits for `postgres` to be healthy, bind-mounts `./server/app:/app/app` for source reload, and receives a Compose-built container `DATABASE_URL` using hostname `postgres` and port `5432`. |
| `pgadmin` | `pgadmin` | Optional browser UI for PostgreSQL | Host `127.0.0.1:${PGADMIN_PORT:-5050}` → container `${PGADMIN_CONTAINER_PORT:-80}` | Image `dpage/pgadmin4:9`, waits for healthy `postgres`, requires `PGADMIN_DEFAULT_EMAIL` and `PGADMIN_DEFAULT_PASSWORD`, stores settings in `pgadmin_data`. |
| `frontend-dev` | `frontend-dev` | Optional Vite/HMR frontend | Host `127.0.0.1:${FRONTEND_DEV_PORT:-5173}` → `5173` | Builds `./client` `development` target, waits for healthy `api`, bind-mounts source, proxies `/api` to `api:8000`. See [Frontend Docker Environment](../client/docs/development/frontend-docker-environment.md). |
| `frontend` | `frontend` | Optional production Nginx frontend | Host `127.0.0.1:${FRONTEND_PORT:-8080}` → `8080` | Builds `./client` `production` target, waits for healthy `api`, serves SPA and proxies `/api` to `api:8000`. See [Frontend Docker Environment](../client/docs/development/frontend-docker-environment.md). |

The default Compose stack contains only `postgres` and `api`. `pgadmin`, `frontend-dev`, and `frontend` are opt-in profiles. There are **no** Redis or Celery services.

### Initial environment setup

From the repository root:

```bash
cp server/.env.example server/.env
```

Edit `server/.env` and replace all `CHANGE_ME` placeholders. Compose requires `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `SECRET_KEY`; enabling pgAdmin additionally requires `PGADMIN_DEFAULT_EMAIL` and `PGADMIN_DEFAULT_PASSWORD`. The database password for Compose must use only URL-unreserved characters.

All Compose commands below use `--env-file server/.env` so Compose reads the same file from the repository root.

### Starting the backend environment

Start `postgres` and `api` in the foreground:

```bash
docker compose --env-file server/.env up --build
```

Or in the background:

```bash
docker compose --env-file server/.env up --build -d
```

The `api` service waits for PostgreSQL to report healthy. The API is available at `http://127.0.0.1:8000` (or `API_PORT`).

Start only PostgreSQL for host-side development:

```bash
docker compose --env-file server/.env up -d postgres
```

Start pgAdmin with its PostgreSQL dependency:

```bash
docker compose --env-file server/.env --profile pgadmin up -d pgadmin
```

Start the full stack with pgAdmin:

```bash
docker compose --env-file server/.env --profile pgadmin up --build -d
```

### Checking status, health, and logs

```bash
# Service status and health
docker compose --env-file server/.env ps

# API liveness (process responding)
curl http://127.0.0.1:8000/health

# API readiness (database connectivity; 200 ready or 503 not_ready)
curl -i http://127.0.0.1:8000/ready

# Follow API logs
docker compose --env-file server/.env logs -f api

# Follow PostgreSQL logs
docker compose --env-file server/.env logs -f postgres

# Follow all active service logs
docker compose --env-file server/.env logs -f
```

PostgreSQL-level checks:

```bash
docker compose --env-file server/.env exec -T postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
docker compose --env-file server/.env exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT 1;"'
```

### pgAdmin

Set `PGADMIN_DEFAULT_EMAIL` and `PGADMIN_DEFAULT_PASSWORD` in `server/.env`, then start the profile:

```bash
docker compose --env-file server/.env --profile pgadmin up -d pgadmin
```

Open `http://127.0.0.1:5050` (or `PGADMIN_PORT`) and register the M-Entry PostgreSQL server from inside pgAdmin with:

- Host: `postgres`
- Port: `5432`
- Maintenance database: `POSTGRES_DB`
- Username: `POSTGRES_USER`
- Password: `POSTGRES_PASSWORD`

Use the Compose service hostname `postgres` and internal port `5432`, not the host-published `127.0.0.1:${POSTGRES_PORT}` address. pgAdmin settings persist in the `pgadmin_data` volume, separate from PostgreSQL data.

### Stopping, rebuilding, and resetting

Stop and remove the active containers and network while preserving named database volumes:

```bash
docker compose --env-file server/.env down
```

Rebuild after changing `server/Dockerfile`, `server/requirements.txt`, or files copied into the image:

```bash
docker compose --env-file server/.env up --build -d
```

Force a clean API container recreation:

```bash
docker compose --env-file server/.env up --build --force-recreate -d
```

Application code under `server/app` is bind-mounted for Uvicorn reload, so ordinary Python source changes do not require an image rebuild. Changes to `server/migrations` are not bind-mounted into the API container; migrations are run host-side against the host-published database port as described below.

Warning: resetting the database volume permanently deletes all PostgreSQL data:

```bash
docker compose --env-file server/.env down -v
```

Use it only when intentionally discarding local data.

### Host versus container database addresses

| Client location | Address | Source |
| --- | --- | --- |
| API container | `postgres:5432` | Compose-built container `DATABASE_URL` |
| Host machine / host-side Alembic | `127.0.0.1:${POSTGRES_PORT}` | `DATABASE_URL` in `server/.env` |

Inside the API container, `localhost` and `127.0.0.1` refer to the API container itself, not PostgreSQL. Compose overrides the container `DATABASE_URL` with a URL using service hostname `postgres`; do not add a second Docker-specific URL to `server/.env`. See [Docker Development Environment](../docs/development/docker-development.md) for the complete Docker guide.

## Database and Migrations

### Database configuration

Configuration is centralized in `server/app/core/config.py` through the Pydantic `Settings` class and cached `get_settings()` accessor. Configuration precedence is:

1. Process/deployment environment variables.
2. Values in `server/.env`.
3. Field defaults in `server/app/core/config.py`.

`DATABASE_SOURCE` selects the active database URL:

- `local` (default): `DATABASE_URL` is required and active.
- `supabase`: `SUPABASE_DATABASE_URL` is required and becomes the active `database_url`; `DATABASE_URL` is ignored by the application even if present.

Both values are stored as `SecretStr`. The active URL may use `postgresql+asyncpg://`, `postgresql://`, or `postgres://` (Render-style URLs are normalized to `postgresql+asyncpg://`), include a host and a single database path segment, have no fragment, and pass host/port validation. Query parameter `sslmode` is normalized to asyncpg's `ssl` parameter, so Render URLs with `?sslmode=require` work. For Supabase, use the database connection string, use the database password rather than an API/service-role key, and use `?ssl=require` or `?sslmode=require` unless equivalent TLS settings are supplied. Prefer the session pooler or direct connection for SQLAlchemy async; the transaction pooler on port `6543` requires disabling asyncpg prepared-statement caching and is not the default recommendation.

`server/.env` is resolved relative to `config.py`, so it loads correctly whether commands run from `server/` or the repository root. In production, provide configuration through deployment environment variables, set `ENVIRONMENT=production` and `DEBUG=false`, use a strong non-placeholder `SECRET_KEY`, and use a hosted production database rather than the local Compose service.

### SQLAlchemy async setup

- `server/app/db/base.py` defines the shared declarative `Base(DeclarativeBase)` and naming convention for constraints/indexes.
- `server/app/db/engine.py` creates one async engine with `create_async_engine` using `echo=DEBUG`, `pool_pre_ping=True`, and the validated `DB_POOL_*` settings. Engine construction does not open a connection.
- `server/app/db/session.py` creates an `async_sessionmaker` bound to the existing engine with `expire_on_commit=False`.
- `server/app/db/dependencies.py` provides `get_db()` for request-scoped `AsyncSession` lifecycle management through FastAPI `Depends`. It does not commit or roll back automatically; endpoints/services are responsible for transaction boundaries.
- `server/app/db/connectivity.py` implements `check_database_connectivity()`, which executes `SELECT 1` through the application engine and returns a boolean.
- `server/app/main.py` disposes the engine during application shutdown. `/health` does not query the database; `/ready` calls the connectivity check and returns `503` when unavailable.

### Implemented models

Models are exported through `server/app/models/__init__.py` so they register with `Base.metadata` before Alembic autogeneration or migrations run:

| Model | Table | Key constraints / notes |
| --- | --- | --- |
| `User` | `users` | UUID primary key; unique lowercase `email`; unique mandatory `phone_number`; `account_status` check (`ACTIVE`, `SUSPENDED`, `DEACTIVATED`); timestamps. |
| `Role` | `roles` | Integer primary key; unique `role_name`. Seeded system roles: `ADMINISTRATOR`, `ORGANIZER`, `ATTENDEE`, `USHER`. |
| `UserRole` | `user_roles` | UUID primary key; foreign keys to `users` and `roles` with `ON DELETE CASCADE`; unique `(user_id, role_id)`; index on `role_id`. |
| `Organization` | `organizations` | UUID primary key; `status` check (`ACTIVE`, `SUSPENDED`, `DEACTIVATED`); nullable contact fields; timestamps. |
| `OrganizationMembership` | `organization_members` | UUID primary key; foreign keys to `organizations` and `users` with `ON DELETE CASCADE`; unique `(organization_id, user_id)`; `organization_role` check (`OWNER`, `MANAGER`); `membership_status` check (`ACTIVE`, `SUSPENDED`, `REMOVED`); index on `user_id`; `reactivate()` helper preserves original `joined_at`. |

The full field list, constraints, indexes, relationships, deletion behavior, and migration safety rules are documented in [User and Organization Database Schema](../docs/architecture/user-organization-database-schema.md).

### Alembic migration workflow

Alembic configuration lives in `server/alembic.ini` and `server/migrations/env.py`; revisions live under `server/migrations/versions/`. The migration environment:

- Imports `Base` through `app.models`, setting `target_metadata = Base.metadata`.
- Loads the active database URL from `get_settings()` according to `DATABASE_SOURCE`.
- Uses `compare_type=True`, `compare_server_default=False`, and `include_schemas=False`.
- Creates a dedicated async engine with `NullPool` for online migrations and disposes it afterwards.
- Requires valid application settings (including `SECRET_KEY`), not just database variables.

Current linear revision chain:

```text
f9b0b7e24790 (empty baseline)
  -> 82fa28a30bcf (creates users, roles, user_roles, organizations, organization_members)
  -> 9a8e0b7390e1 (seeds ADMINISTRATOR, ORGANIZER, ATTENDEE, USHER) [head]
```

Run migration commands from `server/` with the virtual environment active:

```bash
alembic --version
alembic heads
alembic current
alembic history
alembic upgrade head
alembic upgrade <revision-id>
alembic downgrade -1
alembic downgrade base
```

Or from the repository root using the explicit config path:

```bash
server/venv/bin/alembic -c server/alembic.ini current
server/venv/bin/alembic -c server/alembic.ini upgrade head
server/venv/bin/alembic -c server/alembic.ini history
```

`alembic current` and `alembic upgrade` connect to the database selected by `DATABASE_SOURCE`; confirm the target before applying or downgrading. Docker Compose does not apply migrations automatically: run Alembic host-side against the host-accessible database address (`127.0.0.1:${POSTGRES_PORT}` for Compose PostgreSQL). Do not copy `venv/bin/alembic` paths into a container shell; the Docker image installs dependencies globally and has no `venv`.

Creating a new migration:

```bash
# From server/
alembic current
alembic revision --autogenerate -m "describe schema change"
git status --short migrations/versions
```

Autogeneration writes a new revision file but does not apply it. Inspect both `upgrade()` and `downgrade()` for unintended drops/type/constraint changes before applying. Autogeneration is not a complete detector for renames or server-default changes; run it only against a controlled development database.

Downgrade safety guards:

- The schema revision `82fa28a30bcf` refuses to drop application tables if any of the five tables contains data.
- The role-seed revision `9a8e0b7390e1` refuses to remove canonical roles referenced by `user_roles`, and otherwise deletes only the four seeded role rows.
- Both require an online database connection. `downgrade base` is not an unconditional destructive reset; review the guards and target first.

Gated migration integration tests (require `DATABASE_SOURCE=local` and a test database name):

```bash
RUN_DATABASE_INTEGRATION_TESTS=1 venv/bin/python -m unittest tests.test_migrations -v
```

## API Documentation

### Implemented endpoints

The only application routes currently defined in `server/app/main.py` are:

| Method | Path | Response | Notes |
| --- | --- | --- | --- |
| `GET` | `/` | `200 {"message": "Welcome to M-Entry API", "status": "running"}` | Root welcome/status response. |
| `GET` | `/health` | `200 {"status": "healthy"}` | Liveness check; does not query the database. |
| `GET` | `/ready` | `200 {"status": "ready", "database": "ok"}` or `503 {"status": "not_ready", "database": "unavailable"}` | Readiness check; executes `SELECT 1` through the application engine. Failure does not expose database exceptions or credentials. |

These handlers do not declare FastAPI `response_model` schemas. The frontend's backend status card validates the documented payload fields and treats unexpected payloads as contract errors.

### Interactive API documentation

FastAPI provides its standard documentation endpoints at the API base URL (`http://127.0.0.1:8000` by default):

- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **ReDoc:** `http://127.0.0.1:8000/redoc`
- **OpenAPI JSON schema:** `http://127.0.0.1:8000/openapi.json`

When the frontend uses `VITE_API_BASE_URL=/api`, its dev/Nginx proxy strips `/api` and forwards requests to the API root, so the same paths are reachable through the running frontend proxy where needed; direct access on the API port is the simplest way to inspect docs.

### Planned functionality not implemented

There are no FastAPI endpoints for authentication/session, organizations, events, ticket tiers, public event discovery, checkout/payment, orders, tickets, or check-in. There are no response schemas for those workflows, no API routers mounted (`server/app/api/` is empty), no service implementations (`server/app/services/` is empty), and no payment/email/SMS/Redis/Celery integration. CORS middleware is implemented for the existing root endpoints; it does not add business APIs. The frontend uses clearly labelled in-memory mock services for these workflows. Proposed contracts and gaps are recorded under `docs/development/pending-*/README.md` and summarized in [FastAPI Integration Status](../docs/development/fastapi-integration-status.md).

## Backend Architecture

```text
server/
├── app/
│   ├── main.py                    FastAPI app, lifespan, /, /health, /ready
│   ├── core/
│   │   └── config.py              Pydantic Settings, validation, secret handling
│   ├── db/
│   │   ├── base.py                Declarative Base and constraint naming convention
│   │   ├── engine.py              Async SQLAlchemy engine factory and disposal
│   │   ├── session.py             Async session factory
│   │   ├── dependencies.py        FastAPI get_db session dependency
│   │   └── connectivity.py        SELECT 1 database connectivity check
│   ├── models/
│   │   ├── __init__.py            Explicit model registration for Alembic
│   │   ├── user.py
│   │   ├── role.py
│   │   ├── user_role.py
│   │   ├── organization.py
│   │   └── organization_membership.py
│   ├── api/                       Empty package (no routers yet)
│   ├── schemas/                   Empty package (no Pydantic API schemas yet)
│   └── services/                  Empty package (no business services yet)
├── migrations/
│   ├── env.py                     Async Alembic environment
│   ├── script.py.mako
│   └── versions/
│       ├── f9b0b7e24790_initial_schema_baseline.py
│       ├── 82fa28a30bcf_create_user_and_organization_tables.py
│       └── 9a8e0b7390e1_seed_system_roles.py
├── tests/                         unittest suites and gated integration tests
├── alembic.ini                    Alembic configuration
├── requirements.txt               Pinned Python dependencies
├── Dockerfile                     python:3.12-slim API image
├── .dockerignore
└── .env.example                   Development environment template
```

`app/main.py` constructs the FastAPI app with settings-derived title/version/debug values and an async lifespan that disposes the database engine on shutdown. `app/core/config.py` is the single configuration boundary: other modules call `get_settings()` rather than reading `.env` or environment variables directly. `app/db/` isolates engine/session/connectivity concerns. `app/models/` holds the implemented ORM schema; model modules are re-exported through `app/models/__init__.py` so Alembic sees them in `Base.metadata`.

## Environment Variables

The template is `server/.env.example`. Copy it to `server/.env` for local use and replace every `CHANGE_ME` placeholder; never commit `server/.env` or real credentials. `Settings` uses `extra="ignore"`, so reserved template variables for planned integrations do not fail validation even though the current application does not read them.

### Application and configuration

| Variable | Purpose | Required | Default / development behavior |
| --- | --- | --- | --- |
| `APP_NAME` | FastAPI application title | No | Code default `M-Entry API`; example sets `"M-Entry API"`. Must not be blank. |
| `APP_VERSION` | FastAPI application version | No | Code default `0.1.0`; must not be blank. |
| `ENVIRONMENT` | Runtime environment selector | Yes (validated) | Default `development`; allowed: `development`, `testing`, `staging`, `production`. |
| `DEBUG` | Enables SQLAlchemy echo logging and FastAPI debug mode | No | Code default `false`; example sets `true`. Must be `false` when `ENVIRONMENT` is `staging` or `production`. |
| `API_HOST` | Host-side API bind example for local commands | No | Template value `127.0.0.1`; not read by `Settings` or Compose. Pass the bind host directly to Uvicorn or the chosen tool. |
| `API_PORT` | Host port mapped to the API container in Compose | No | Compose default `8000`; also used as the documented direct API port. Not a `Settings` field. |
| `LOG_LEVEL` | Planned application log level | No | Template value `INFO`; not read by current application code. |

### Docker Compose and PostgreSQL

| Variable | Purpose | Required | Default / development behavior |
| --- | --- | --- | --- |
| `COMPOSE_PROJECT_NAME` | Compose project-name convention | No | Template value `m_entry`; not referenced by `compose.yaml`. Export/configure it through the Compose environment if you want a custom project name. |
| `DOCKER_RESTART_POLICY` | Compose restart policy for services | No | Compose default `unless-stopped`. |
| `POSTGRES_IMAGE` | PostgreSQL container image | No | Compose default `postgres:16`. |
| `POSTGRES_CONTAINER_PORT` | Intended internal PostgreSQL port | No | Template value `5432`. Note: current `compose.yaml` hardcodes container port `5432` in the Postgres mapping and API `DATABASE_URL`; changing this variable alone does not change Compose networking. |
| `POSTGRES_PORT` | Host port published for PostgreSQL (`127.0.0.1`) | No | Compose default `5432`. Update host-side `DATABASE_URL` to match if changed. |
| `POSTGRES_DATA_VOLUME` | Named Docker volume for PostgreSQL data | No | Compose default `m_entry_postgres_data`. |
| `POSTGRES_USER` | PostgreSQL username; also interpolated into container `DATABASE_URL` | Yes for Compose | No Compose fallback (`:?` interpolation); example value `developer`. |
| `POSTGRES_PASSWORD` | PostgreSQL password; also interpolated into container `DATABASE_URL` without URL encoding | Yes for Compose | No Compose fallback; replace `CHANGE_ME...`. Use only URL-unreserved characters for Compose-local PostgreSQL. |
| `POSTGRES_DB` | PostgreSQL database name; also interpolated into container `DATABASE_URL` | Yes for Compose | No Compose fallback; example value `m_entry_db`. |

### Database, ORM, and migrations

| Variable | Purpose | Required | Default / development behavior |
| --- | --- | --- | --- |
| `DB_DIALECT` | Template database dialect hint | No | Example `postgresql`; not read by application code. The active URL scheme enforces PostgreSQL asyncpg. |
| `DB_DRIVER` | Template database driver hint | No | Example `asyncpg`; not read by application code. |
| `DATABASE_SOURCE` | Selects active database URL source | No | Code default `local`; allowed: `local` or `supabase`. |
| `DATABASE_URL` | Active PostgreSQL URL when `DATABASE_SOURCE=local`; host-side URL for local development, or Render PostgreSQL URL in deployment | Yes when `DATABASE_SOURCE=local` | No code default; accepts `postgresql+asyncpg://`, `postgresql://`, or `postgres://` (normalized to `postgresql+asyncpg://`) and adapts `?sslmode=require` to asyncpg's `?ssl=require`. Example includes `CHANGE_ME...`. Stored as `SecretStr`. |
| `SUPABASE_DATABASE_URL` | Active PostgreSQL URL when `DATABASE_SOURCE=supabase` | Yes when `DATABASE_SOURCE=supabase` | No code default; accepts `postgresql+asyncpg://` or `postgresql://` (prefer `?ssl=require` or `?sslmode=require`). Stored as `SecretStr`. |
| `DB_POOL_SIZE` | SQLAlchemy async engine pool size | No | Code and Compose default `5`; must be greater than `0`. |
| `DB_MAX_OVERFLOW` | Maximum pool overflow connections | No | Code and Compose default `10`; must be greater than or equal to `0`. |
| `DB_POOL_TIMEOUT` | Pool connection wait timeout in seconds | No | Code and Compose default `30`; must be a finite number greater than `0`. |
| `DB_POOL_RECYCLE` | Pool connection recycle interval in seconds | No | Code and Compose default `1800`; must be greater than `0`. |
| `ALEMBIC_CONFIG` | Template pointer to the Alembic config file | No | Template value `alembic.ini`; not referenced by application code or Compose. Use `-c server/alembic.ini` from the repository root or run from `server/`. |

### pgAdmin profile

| Variable | Purpose | Required | Default / development behavior |
| --- | --- | --- | --- |
| `PGADMIN_CONTAINER_NAME` | Explicit container name for pgAdmin | No | Compose default `m_entry_pgadmin`. |
| `PGADMIN_IMAGE` | pgAdmin image and tag | No | Compose default `dpage/pgadmin4:9`. |
| `PGADMIN_DEFAULT_EMAIL` | pgAdmin login email | Yes when `--profile pgadmin` is enabled | No Compose fallback (`:?`); example `admin@m-entry.local`. Replace for local use. |
| `PGADMIN_DEFAULT_PASSWORD` | pgAdmin login password | Yes when `--profile pgadmin` is enabled | No Compose fallback; example `CHANGE_ME...`; replace locally. Never commit a real credential. |
| `PGADMIN_PORT` | Host port for pgAdmin UI | No | Compose default `5050`; bound to `127.0.0.1`. |
| `PGADMIN_CONTAINER_PORT` | Internal pgAdmin container port | No | Compose default `80`. |
| `PGADMIN_DATA_VOLUME` | Named Docker volume for pgAdmin settings | No | Compose default `m_entry_pgadmin_data`. |

### Security, CORS, and reserved authentication settings

| Variable | Purpose | Required | Default / development behavior |
| --- | --- | --- | --- |
| `SECRET_KEY` | Application secret key; validated at startup | Yes (application and Compose) | No code default; at least 32 UTF-8 bytes, no leading/trailing whitespace. Generation command in [Local Development Setup](#local-development-setup). Production rejects placeholder values. Stored as `SecretStr`. |
| `JWT_ALGORITHM` | Planned JWT signing algorithm | No | Template value `HS256`; not read by current application code; JWT auth is not implemented. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Planned access-token lifetime | No | Template value `30`; not read by current code; auth is not implemented. |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Planned refresh-token lifetime | No | Template value `7`; not read by current code; auth is not implemented. |
| `PASSWORD_HASH_ALGORITHM` | Planned password hashing algorithm | No | Template value `bcrypt`; not read by current code; password hashing is not implemented. |
| `CORS_ORIGINS` | Browser origins allowed by `CORSMiddleware` | No | Comma-separated list; defaults to `http://localhost:5173,http://127.0.0.1:5173`. Must contain valid HTTP(S) origins without paths/credentials; wildcard `*` is accepted but explicit origins are recommended. Production Static Site deployments must add the frontend origin. |
| `CORS_ALLOW_METHODS` | HTTP methods allowed by `CORSMiddleware` | No | Comma-separated; defaults to `GET,POST,PUT,PATCH,DELETE,OPTIONS`. |
| `CORS_ALLOW_HEADERS` | Request headers allowed by `CORSMiddleware` | No | Comma-separated; defaults to `Authorization,Content-Type,Accept`. |

### Reserved Redis, Celery, email, SMS, and URL settings

These variables exist in `server/.env.example` for planned functionality but are **not used by current application code or Compose**:

| Variables | Intended purpose | Current status |
| --- | --- | --- |
| `REDIS_CONTAINER_NAME`, `REDIS_IMAGE`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_DB`, `REDIS_URL` | Planned Redis service/cache/queue configuration | **Not required.** No Redis service, dependency, or code is implemented. Template defaults include `m_entry_redis`, `redis:7`, `localhost`, `6379`, empty password, DB `0`, and `redis://localhost:6379/0`. |
| `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | Planned Celery broker/result backend | **Not required.** No Celery package, worker, or task code is implemented. Template defaults point at localhost Redis (`redis://localhost:6379/0` and `/1`). |
| `RESEND_API_KEY`, `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` | Planned Resend email delivery | **Not required.** No email code or dependency is implemented. Template defaults are empty `RESEND_API_KEY`/`MAIL_FROM_EMAIL` and `MAIL_FROM_NAME="M-Entry"`. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `TWILIO_WHATSAPP_NUMBER` | Planned Twilio SMS/WhatsApp messaging | **Not required.** No SMS/WhatsApp code or dependency is implemented; all four template values are empty. |
| `FRONTEND_URL`, `BACKEND_URL` | Template URLs for local frontend/backend addresses | **Not required.** Not read by current application code; template examples are `http://localhost:5173` and `http://localhost:8000`. |
| `FRONTEND_DEV_PORT` | Host port for the optional `frontend-dev` Compose profile | **Not required.** Compose interpolation default `5173`; read by `compose.yaml`, not by the backend application. |
| `FRONTEND_PORT` | Host port for the optional `frontend` production profile | **Not required.** Compose interpolation default `8080`; read by `compose.yaml`, not by the backend application. |

## Root-Level Developer Workflow

The backend and frontend are separate applications in the same repository. Backend commands run from `server/` (or the repository root for Compose); frontend commands run from `client/`. See the [Frontend Developer Guide](../client/README.md) for frontend setup and workflows.

1. **Start backend services:**
   - Docker Compose from the repository root:
     ```bash
     cp server/.env.example server/.env
     # edit server/.env and replace CHANGE_ME values
     docker compose --env-file server/.env up --build -d
     ```
   - Apply migrations from the repository root (host-side, using the virtual environment) if the database is new:
     ```bash
     server/venv/bin/alembic -c server/alembic.ini upgrade head
     ```
   - Or run locally from `server/`: `uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload`.
2. **Start the frontend** from `client/`:
   ```bash
   npm ci
   npm run dev
   ```
   The Vite development server proxies `/api` to `http://127.0.0.1:8000` by default. Docker frontend profiles are documented in [Frontend Docker Environment](../client/docs/development/frontend-docker-environment.md).
3. **Configure the frontend API base URL** if needed: `VITE_API_BASE_URL=/api` is the same-origin default and works through the Vite/Nginx proxy. Do not set it to `http://api:8000` in browser-visible configuration.
4. **Understand API proxying:** the frontend sends `/api/...` requests to the Vite/Nginx proxy, which strips the `/api` prefix before forwarding to FastAPI. The live dashboard integration uses `/health` and `/ready`; all other frontend feature workflows are mock-backed.
5. **Access the services and docs:**
   - Backend API: `http://127.0.0.1:8000` (or `API_PORT`)
   - Swagger UI: `http://127.0.0.1:8000/docs`
   - ReDoc: `http://127.0.0.1:8000/redoc`
   - Frontend local: `http://localhost:5173`
   - Frontend Docker dev: `http://127.0.0.1:${FRONTEND_DEV_PORT:-5173}`
   - Frontend Docker production: `http://127.0.0.1:${FRONTEND_PORT:-8080}`
6. **Run tests in each application:**
   - Backend (from `server/`): `python -m unittest discover -s tests -t . -v`
   - Frontend (from `client/`): `npm run lint`, `npm test`, `npm run build`

## Troubleshooting

### Database connection failures

- Check API readiness with `curl -i http://127.0.0.1:8000/ready`. HTTP `503` means the API process is running but the database check failed; `/health` may still return `200`.
- Confirm `DATABASE_SOURCE` selects the intended database (`local` uses `DATABASE_URL`; `supabase` uses `SUPABASE_DATABASE_URL`).
- Verify the active URL uses `postgresql+asyncpg://`, `postgresql://`, or `postgres://` (normalized automatically), has a host and single database path, and has no fragment or trailing colon/empty port. Use `?ssl=require` or `?sslmode=require` when TLS is required for an external database URL.
- In Docker, the API container must use hostname `postgres`; host-side tools and Alembic must use `127.0.0.1:${POSTGRES_PORT}`. Do not use `localhost` inside the API container.
- For Compose-local PostgreSQL, confirm `POSTGRES_PASSWORD` contains only URL-unreserved characters; otherwise the container `DATABASE_URL` is invalid.
- Check PostgreSQL health and logs:
  ```bash
  docker compose --env-file server/.env ps
  docker compose --env-file server/.env logs postgres
  ```
- For Supabase, verify the project connection string, database password (not API/service-role key), TLS setting (`?ssl=require`), and network reachability. Successful local Docker checks do not prove Supabase connectivity.

### Migration failures

- Compose does not run migrations automatically. If tables or seed roles are missing, run `alembic upgrade head` host-side against the host-accessible database address.
- `alembic current`, `upgrade`, and `autogenerate` load application settings; ensure `server/.env` has a valid `SECRET_KEY` and active database configuration.
- Confirm `DATABASE_SOURCE` and the target database before applying or downgrading migrations.
- From the repository root, pass `-c server/alembic.ini`; Alembic looks for `alembic.ini` in the current directory by default.
- `alembic upgrade head` fails on an already-seeded database if the canonical system roles already exist (the seed guard is intentional).
- `alembic downgrade` refuses to drop populated application tables or canonical roles referenced by `user_roles`; this is a safety guard, not a bug.
- Run `alembic heads`/`alembic history` to inspect the linear chain; the expected head is `9a8e0b7390e1`.

### Redis or Celery issues

- Redis and Celery are not implemented in the current repository. There is no Redis/Celery Compose service, no broker connection in application code, and no worker command to start. No Redis/Celery configuration is required for the current backend or test suite.
- The `REDIS_*` and `CELERY_*` variables in `server/.env.example` are reserved for future implementation. Do not add a Redis dependency to fix current startup or API behavior.

### Docker container issues

- Compose interpolation errors such as `POSTGRES_DB must be set in server/.env` mean `server/.env` is missing or incomplete. Create it from `server/.env.example`, replace `CHANGE_ME` values, and pass `--env-file server/.env`.
- Run `docker compose --env-file server/.env ps` and inspect `logs api`/`logs postgres` when a service is unhealthy.
- The API waits for PostgreSQL to become healthy. If PostgreSQL is stuck, check volume/port conflicts and Postgres logs.
- If dependency or Dockerfile changes are not reflected, rebuild with `docker compose --env-file server/.env up --build -d`.
- pgAdmin must connect to host `postgres` on port `5432` inside the Compose network, not `127.0.0.1`.
- Do not run `docker compose down -v` unless you intend to delete the database volume and all local data.

### Missing environment variables and API startup failures

- `ConfigurationError` at startup means settings validation failed. Read the API logs; messages identify the offending variable without printing secret values.
- Common causes: `SECRET_KEY` shorter than 32 UTF-8 bytes or containing leading/trailing whitespace; `DATABASE_URL` using an unsupported scheme (use `postgresql+asyncpg://`, `postgresql://`, or `postgres://`); missing `SUPABASE_DATABASE_URL` when `DATABASE_SOURCE=supabase`; `DEBUG=true` with `ENVIRONMENT=staging` or `production`; placeholder credentials in production; invalid `CORS_ORIGINS`/methods/headers; invalid pool settings.
- Generate a valid secret with `python -c "import secrets; print(secrets.token_urlsafe(32))"` and place it in `server/.env` (or the deployment environment).
- Remember precedence: process environment overrides `server/.env`, which overrides code defaults. Exporting stale variables in your shell can override the file you edited.

### Port conflicts

- Change `API_PORT`, `POSTGRES_PORT`, or `PGADMIN_PORT` in `server/.env`, then restart the affected Compose services.
- If you change `POSTGRES_PORT`, also update the host-side `DATABASE_URL` in `server/.env` to match; leave the container-side Compose URL targeting `postgres:5432`.
- For host-side Uvicorn or PostgreSQL, stop the conflicting process or choose unused ports and configure `DATABASE_URL` accordingly.
- Frontend profile ports (`FRONTEND_DEV_PORT`, `FRONTEND_PORT`, default `5173`/`8080`) are also configurable in `server/.env`; see [Frontend Docker Environment](../client/docs/development/frontend-docker-environment.md).

### CORS issues

- Local Vite/Nginx `/api` proxying is same-origin and needs no CORS configuration beyond the defaults. A separately hosted frontend (for example a Render Static Site) calls the backend cross-origin and requires its exact origin in `CORS_ORIGINS` on the backend.
- `CORS_ORIGINS` values are comma-separated HTTP(S) origins without trailing slashes, paths, or credentials. Include every origin users open in the browser (for example a custom frontend domain) and restart/redeploy the backend after changing them.
- Preflight OPTIONS responses return `access-control-allow-origin` only for configured origins; `allow_credentials` is disabled. See [Manual Render Backend Deployment](../docs/deployment/render-backend-manual.md) for the deployment check commands.

## Additional Documentation

- [Project README](../README.md)
- [Frontend Developer Guide](../client/README.md)
- [Backend Environment Configuration](../docs/development/environment-configuration.md)
- [DevOps: Docker Image Publishing and Production Deployment](../docs/DEVOPS.md)
- [Manual Render Backend Deployment](../docs/deployment/render-backend-manual.md)
- [Docker Development Environment](../docs/development/docker-development.md)
- [FastAPI Integration Status](../docs/development/fastapi-integration-status.md)
- [User and Organization Database Schema](../docs/architecture/user-organization-database-schema.md)
- [Frontend Environment Configuration](../client/docs/development/frontend-environment-configuration.md)
- [Frontend Docker Environment](../client/docs/development/frontend-docker-environment.md)
- [Frontend Testing](../client/docs/development/frontend-testing.md)
- Pending backend contract documents: `docs/development/pending-authentication/README.md`, `docs/development/pending-organizations/README.md`, `docs/development/pending-role-context/README.md`, `docs/development/pending-events/README.md`, `docs/development/pending-event-lifecycle/README.md`, `docs/development/pending-ticket-tiers/README.md`, `docs/development/pending-public-events/README.md`, `docs/development/pending-checkout/README.md`, `docs/development/pending-orders/README.md`, `docs/development/pending-tickets/README.md`, and `docs/development/pending-checkin/README.md`
