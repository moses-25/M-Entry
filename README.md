# M-Entry

M-Entry is a web-based event ticketing and management platform for event organisers, attendees, and entry staff. This monorepo contains the React frontend (`client/`), the FastAPI backend (`server/`), and shared architecture, development, and design documentation.

> **Current implementation boundary:** the FastAPI application currently exposes only `GET /`, `GET /health`, and `GET /ready`. The frontend's live backend integration is limited to the dashboard `/health` and `/ready` status card. Authentication, organizations, events, ticket tiers, checkout/payment, orders, tickets, and check-in use clearly labelled in-memory mock services. Redis, Celery, real payment processing, ticket issuance, and production authentication are not implemented. See [FastAPI Integration Status](docs/development/fastapi-integration-status.md).

## Table of Contents

- [Main Features](#main-features)
- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Docker Compose](#docker-compose)
- [Developer Guides](#developer-guides)
- [Additional Documentation](#additional-documentation)

## Main Features

### Frontend

- Public landing, event discovery, and event detail pages.
- Registration and login screens, protected routes, role-aware workspace navigation, and organization switching.
- Organizer event, ticket-tier, lifecycle, and orders/attendee views.
- Attendee checkout/payment status flow and ticket wallet with ticket detail pages.
- Usher assigned-event and check-in/scan result views.
- Dashboard backend health and readiness status card calling the live FastAPI `/health` and `/ready` endpoints.

### Backend

- Typed configuration loading and validation from `server/.env` and process environment variables.
- Async SQLAlchemy engine, session factory, FastAPI database dependency, and PostgreSQL connectivity check.
- Initial identity and organization schema: `User`, `Role`, `UserRole`, `Organization`, and `OrganizationMembership`.
- Alembic migrations that create the application tables and seed the initial system roles.
- FastAPI liveness/readiness endpoints at `/`, `/health`, and `/ready`.
- Local Docker Compose stack for PostgreSQL, the API, and optional pgAdmin/frontend profiles.

## Technology Stack

| Area | Technology |
| --- | --- |
| Frontend | React `19.3.1`, React Router `7.18.8`, Vite `8.4.0`, Tailwind CSS `4.3.5`, JavaScript/JSX |
| Frontend tooling | Oxlint `1.94.0`, Node.js built-in test runner, Vitest `5.1.2`, `jsdom`, Testing Library |
| Backend | Python `3.12`, FastAPI `0.165.0`, Uvicorn `0.55.0`, Pydantic `2.14.4`, `pydantic-settings` `2.16.3` |
| Data | PostgreSQL `16`, SQLAlchemy `2.1.9` async, `asyncpg` `0.32.0`, Alembic `1.20.1` |
| Containers | Docker Engine and Docker Compose v2; Nginx unprivileged `1.27-alpine` for the production frontend image |
| CI | GitHub Actions workflows for frontend lint/tests/build and backend tests; no image publishing or deployment automation |

## Repository Structure

```text
.
├── README.md                     Project overview and navigation (this file)
├── client/                       React single-page application
│   ├── README.md                 Complete frontend developer guide
│   ├── src/                      App providers, router, API client, shared components, features
│   ├── docs/development/         Frontend environment, Docker, and testing guides
│   ├── Dockerfile                Development, build, and production stages
│   └── nginx.conf                Production SPA serving and /api proxy
├── server/                       FastAPI backend
│   ├── README.md                 Complete backend developer guide
│   ├── app/                      Application, configuration, database, and models
│   ├── migrations/               Alembic migration environment and revisions
│   ├── tests/                    unittest suites and optional database integration tests
│   ├── Dockerfile                Backend API image
│   └── .env.example              Development environment template
├── docs/
│   ├── architecture/             Database schema and architecture documentation
│   ├── development/              Docker, environment, integration status, and pending contracts
│   └── resources/                Project documentation and design diagrams
├── compose.yaml                  PostgreSQL, API, pgAdmin, and frontend profiles
└── .github/workflows/            Frontend and backend CI workflows
```

## Prerequisites

- **Node.js:** `^20.19.0 || >=22.12.0` (Node 22 is recommended and pinned in `client/.nvmrc`) with npm.
- **Python:** `3.12` with `venv` and `pip` for local backend development.
- **PostgreSQL:** `16` for local backend development, or use the Compose `postgres` service.
- **Docker Engine and Docker Compose v2:** for the containerized workflow.
- **Git:** for cloning and branch management.

Redis is not required for the current implementation; there are no Redis or Celery services.

## Quick Start

These commands run from the repository root unless noted otherwise. For complete configuration rules and troubleshooting, use the [Backend Developer Guide](server/README.md) and [Frontend Developer Guide](client/README.md).

### 1. Configure the backend environment

```bash
cp server/.env.example server/.env
# Edit server/.env: replace every CHANGE_ME value and configure local PostgreSQL credentials.
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

Place the generated value in `SECRET_KEY`. `server/.env` is ignored by Git and must never be committed. The host-side `DATABASE_URL` must use the exact `postgresql+asyncpg://` scheme.

### 2. Start the backend

Ensure PostgreSQL is running and that the host-side `DATABASE_URL` in `server/.env` points to it. If you want to use the Compose PostgreSQL service instead of an existing server, start it from the repository root first:

```bash
docker compose --env-file server/.env up -d postgres
```

Wait for PostgreSQL to become healthy, then run the following from `server/`:

```bash
python3 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Compose does not apply migrations automatically.

### 3. Start the frontend

In another terminal, from `client/`:

```bash
npm ci
npm run dev
```

Open `http://localhost:5173`. The Vite development server proxies `/api` requests to `http://127.0.0.1:8000` by default, stripping the `/api` prefix.

Backend endpoints and documentation are available at:

- API root: `http://127.0.0.1:8000/`
- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`
- Health check: `http://127.0.0.1:8000/health`
- Readiness check: `http://127.0.0.1:8000/ready`

## Docker Compose

The repository root contains `compose.yaml`. Compose requires `server/.env` with all required values set; pass `--env-file server/.env` so the same file is used from the repository root.

Start the default backend stack (`postgres` and `api`):

```bash
docker compose --env-file server/.env up --build -d
```

Optional services are opt-in profiles:

| Profile | Service | Default local URL | Purpose |
| --- | --- | --- | --- |
| Default | `postgres`, `api` | API: `http://127.0.0.1:8000`; PostgreSQL: `127.0.0.1:5432` | Local database and FastAPI API |
| `pgadmin` | `pgadmin` | `http://127.0.0.1:5050` | Browser UI for PostgreSQL |
| `frontend-dev` | `frontend-dev` | `http://127.0.0.1:5173` | Vite development server with HMR |
| `frontend` | `frontend` | `http://127.0.0.1:8080` | Production frontend build served by Nginx |

Enable a profile by including its name and service, for example:

```bash
docker compose --env-file server/.env --profile frontend-dev up --build frontend-dev
docker compose --env-file server/.env --profile frontend up --build -d frontend
docker compose --env-file server/.env --profile pgadmin up -d pgadmin
```

The API and pgAdmin wait for PostgreSQL to become healthy, and the frontend services wait for the API to become healthy. Migrations remain a host-side step; see [Docker Development Environment](docs/development/docker-development.md) and the [Backend Developer Guide](server/README.md). Use `docker compose --env-file server/.env down` to stop the stack without deleting named volumes; only add `-v` when intentionally discarding local database data.

For production, published frontend and backend images from GHCR are run with `docker-compose.prod.yml`. See [DevOps: Docker Image Publishing and Production Deployment](docs/DEVOPS.md) for workflows, image tags, production Compose commands, and Render deployment guidance.

## Developer Guides

- **[Frontend Developer Guide](client/README.md)** — local setup, environment variables, Docker profiles, directory architecture, routes and mock/live boundaries, design system, testing, and troubleshooting.
- **[Backend Developer Guide](server/README.md)** — local Python setup, Docker stack and pgAdmin, database/Alembic workflow, implemented API endpoints, architecture, all environment variables, and troubleshooting.

## Additional Documentation

- [DevOps: Docker Image Publishing and Production Deployment](docs/DEVOPS.md)
- [Manual Render Backend Deployment](docs/deployment/render-backend-manual.md)
- [Manual Render Frontend Deployment](docs/deployment/render-frontend-manual.md)
- [FastAPI Integration Status](docs/development/fastapi-integration-status.md)
- [Docker Development Environment](docs/development/docker-development.md)
- [Backend Environment Configuration](docs/development/environment-configuration.md)
- [User and Organization Database Schema](docs/architecture/user-organization-database-schema.md)
- [Frontend Environment Configuration](client/docs/development/frontend-environment-configuration.md)
- [Frontend Docker Environment](client/docs/development/frontend-docker-environment.md)
- [Frontend Testing](client/docs/development/frontend-testing.md)
- [M-Entry UI/UX Design and Frontend Implementation Guidelines](client/M-ENTRY-UI-UX-DESIGN-GUIDELINES.md)
- Pending backend contract documents under `docs/development/pending-*/README.md`
- Project documentation and design resources under `docs/resources/`
