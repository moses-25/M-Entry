# DevOps: Docker Image Publishing and Production Deployment

This document describes the continuous integration and container publishing
pipeline implemented for M-Entry. It covers GitHub Container Registry (GHCR)
publishing, the production Compose stack, and deployment of the published
images to container platforms such as Render.

## 1. Architecture

M-Entry is a monorepo with two independently deployable applications:

| Component | Location | Runtime | Image |
| --- | --- | --- | --- |
| Backend | `server/` | Python 3.12 / FastAPI / Uvicorn | `ghcr.io/moses-25/m-entry-backend` |
| Frontend | `client/` | React 19 static build / Nginx | `ghcr.io/moses-25/m-entry-frontend` |
| Database | `compose.yaml`, `docker-compose.prod.yml` | PostgreSQL 16 | `postgres:16` (local/production Compose only) |

The frontend container serves the Vite production bundle with unprivileged
Nginx. Browser API requests use the same-origin `/api` prefix and are proxied
by Nginx to the backend `API_UPSTREAM` (default `http://api:8000`).

The backend container runs Uvicorn as a non-root user on port `8000` by default
and honours the `PORT` environment variable at runtime for platforms such as
Render.

The production Compose stack does not contain external cache or queue services:
Redis and Celery are not implemented in this repository.

## 2. GitHub Container Registry images

Images are published under the GitHub account that owns the repository. The
workflow computes the names dynamically from `github.repository` and lowercases
them to comply with Docker naming rules:

- `ghcr.io/<owner>/<repository>-backend`
- `ghcr.io/<owner>/<repository>-frontend`

For `moses-25/M-Entry` the published names are:

- `ghcr.io/moses-25/m-entry-backend`
- `ghcr.io/moses-25/m-entry-frontend`

Forks publish under their own owner/repository name automatically.

### Tags

| Trigger | Tags applied | Notes |
| --- | --- | --- |
| Push or merge to `main` | `latest`, full 40-character Git commit SHA | `latest` always points to the latest successful `main` build; the SHA tag identifies the exact source revision. |
| Push of a release tag (for example `v1.0.0`) | `v1.0.0`, full 40-character Git commit SHA | The version tag is published from the tagged commit. `latest` is **not** moved by release tags. |
| Pull request targeting `main` | None | Images are built locally (`load: true`) only; nothing is logged in to GHCR or pushed. |

`flavor: latest=false` disables `docker/metadata-action`'s automatic `latest`
tag on semver releases. `latest` is added only by the explicit
`type=raw,value=latest,enable={{is_default_branch}}` rule on the default branch.

The workflow writes the standard Open Container Initiative labels supplied by
`docker/metadata-action`, including `org.opencontainers.image.source`, so GHCR
associates both packages with this repository.

## 3. GitHub Actions workflow

### Files

| File | Purpose |
| --- | --- |
| `.github/workflows/docker-publish.yml` | Entry workflow for pull request validation, `main` publishing, and release tag publishing. |
| `.github/workflows/backend-ci.yml` | Reusable backend test workflow (`on: workflow_call`) with a PostgreSQL 16 service. |
| `.github/workflows/frontend-ci.yml` | Reusable frontend lint, test, and build workflow (`on: workflow_call`). |

The reusable test workflows are called by `docker-publish.yml`, so tests run on
pull requests, `main` pushes, and release tags, and image publishing waits for
both test jobs to succeed.

### Triggers

`docker-publish.yml` runs on:

- `pull_request` targeting `main`
- `push` to `main`
- `push` of tags matching `v*.*.*`

A release tag is additionally validated against `^v[0-9]+\.[0-9]+\.[0-9]+$`
before any image is built or pushed.

### Pull request validation

Pull requests targeting `main`:

1. Run the backend test suite against PostgreSQL.
2. Run frontend lint, unit/DOM tests, and production build.
3. Build both the backend and frontend production images with Docker Buildx for
   `linux/amd64`, loading them into the runner to validate the Dockerfiles.
4. Use GitHub Actions BuildKit cache (`type=gha`) for faster rebuilds.

The GHCR login step is skipped on pull requests (`if: github.event_name !=
'pull_request'`), and the build step sets `push: false` for pull requests. Pull
requests cannot publish or overwrite `latest`.

### Publishing from `main`

On a push or merge to `main` the workflow:

1. Runs both test workflows.
2. Logs in to `ghcr.io` with the automatically provided `GITHUB_TOKEN`
   (no personal access token is configured in the workflow).
3. Builds and pushes both production images with the `latest` and full Git SHA
   tags.
4. Uses separate GitHub Actions cache scopes for the backend and frontend.

The frontend production build is given the default `VITE_API_BASE_URL=/api`
build argument. The backend build uses the `production` Dockerfile target.

### Release publishing

Pushing a tag such as `v1.0.0` runs the same tests and builds both images with
the version tag (`v1.0.0`) and the full Git SHA tag. `latest` remains owned by
the `main` branch workflow. Tags that do not match the `vMAJOR.MINOR.PATCH`
pattern fail validation before pushing.

### Permissions and concurrency

```yaml
permissions:
  contents: read
```

The `docker` job adds:

```yaml
permissions:
  contents: read
  packages: write
```

No personal access token is required for publishing. Workflow concurrency is
grouped by Git ref; pull request runs cancel superseded runs while `main` runs
are queued so publishing does not race.

### Pinned actions

Actions are pinned to immutable commit SHAs with the corresponding release
version documented in comments:

| Action | Version | Commit SHA |
| --- | --- | --- |
| `actions/checkout` | `v7.0.1` | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-python` | `v7.1.0` | `6d4fd22b20465ccc0f7354476588e8df7c9ca0e0` |
| `actions/setup-node` | `v7.2.0` | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| `docker/setup-buildx-action` | `v4.4.1` | `f87e5991a6d7451dcb8d9637bfbc97413f497069` |
| `docker/login-action` | `v4.8.0` | `8aa5831fb8d48d8f76594c7ddde61ae58019f550` |
| `docker/metadata-action` | `v6.2.0` | `dc802804100637a589fabce1cb79ff13a1411302` |
| `docker/build-push-action` | `v7.4.0` | `c3c9e263c25d99ce0380d002d59b67737d91b0dc` |

## 4. Container runtime configuration

### Backend

`server/Dockerfile` is multi-stage:

- `base` installs Python requirements, copies source, creates non-root user
  `app` (UID/GID 10001), and defines a health check for `/health`.
- `development` keeps `uvicorn ... --reload` and is the target used by
  `compose.yaml` for the local bind-mounted development workflow.
- `production` is the default final stage and runs
  `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}` without reload.

`server/.dockerignore` excludes `.env` files, virtual environments, caches,
tests artifacts, VCS metadata, and editor files from the build context.

### Frontend

`client/Dockerfile` builds the Vite bundle in a Node 22 stage and copies it
into `nginxinc/nginx-unprivileged:1.27-alpine` for the `production` target.
`client/nginx.conf` is copied to `/etc/nginx/templates/default.conf.template`
and rendered at container startup by the official Nginx entrypoint using
`envsubst`.

Runtime environment variables for the frontend production image:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | Port Nginx listens on. Must be greater than `1024` for the unprivileged image. Render sets this automatically (default `10000`). |
| `API_UPSTREAM` | `http://api:8000` | Backend base URL without a trailing slash. Nginx proxies `/api` and `/api/*` to this URL and strips the `/api` prefix. |

`VITE_API_BASE_URL` is a **build-time** browser setting. It defaults to `/api`
in the published image and is embedded in the static bundle. Do not put
secrets or runtime-only values in `VITE_*` variables. The same-origin `/api`
proxy means browser requests normally stay on the frontend origin and do not
require CORS.

`client/.dockerignore` excludes `.env` files, `node_modules`, build output,
documentation, and development metadata from the build context.

## 5. Pulling images locally

For private packages, authenticate first with a GitHub token that has
`read:packages` permission:

```bash
echo "$GHCR_READ_TOKEN" | docker login ghcr.io -u <github-username> --password-stdin
```

Pull the latest main images:

```bash
docker pull ghcr.io/moses-25/m-entry-backend:latest
docker pull ghcr.io/moses-25/m-entry-frontend:latest
```

Pull a release version or inspect immutable digests:

```bash
docker pull ghcr.io/moses-25/m-entry-backend:v1.0.0
docker pull ghcr.io/moses-25/m-entry-frontend:v1.0.0
docker buildx imagetools inspect ghcr.io/moses-25/m-entry-backend:v1.0.0
```

For production deployments, prefer a version tag or a digest reference
(`ghcr.io/moses-25/m-entry-backend@sha256:...`) over the mutable `latest` tag.

## 6. Production Docker Compose

`docker-compose.prod.yml` runs the published images and never uses a local
`build:` context.

- `postgres` is internal only; no host port is published. Data is stored in the
  named volume `m_entry_prod_postgres_data` (override with
  `PROD_POSTGRES_DATA_VOLUME`).
- `api` uses the published backend image and is internal only; the frontend
  proxies `/api` to it over the Compose network.
- `frontend` uses the published frontend image and publishes
  `${FRONTEND_BIND_ADDRESS:-127.0.0.1}:${FRONTEND_PORT:-8080}:8080` by default.
- The production file enforces `ENVIRONMENT=production` and `DEBUG=false` for
  the API, so a development `.env` cannot accidentally turn on debug mode.

Prepare a production environment file outside version control, for example
`.env.production` (ignored by `.gitignore`), containing at least:

```dotenv
POSTGRES_USER=<production-db-user>
POSTGRES_PASSWORD=<URL-safe-production-db-password>
POSTGRES_DB=m_entry_db
SECRET_KEY=<at-least-32-byte-random-secret>
```

Optional variables understood by the production file:

| Variable | Default | Purpose |
| --- | --- | --- |
| `BACKEND_IMAGE` | `ghcr.io/moses-25/m-entry-backend` | Backend image repository. |
| `FRONTEND_IMAGE` | `ghcr.io/moses-25/m-entry-frontend` | Frontend image repository. |
| `IMAGE_TAG` | `latest` | Tag or digest tag applied to both images; set `v1.0.0` or an immutable reference for production. |
| `DATABASE_SOURCE` | `local` | `local` or `supabase`. |
| `SUPABASE_DATABASE_URL` | empty | Required when `DATABASE_SOURCE=supabase`. |
| `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_TIMEOUT`, `DB_POOL_RECYCLE` | application defaults | SQLAlchemy pool settings. |
| `APP_NAME`, `APP_VERSION` | `M-Entry API`, `0.1.0` | Application metadata. |
| `POSTGRES_IMAGE` | `postgres:16` | PostgreSQL image for the bundled database. |
| `FRONTEND_PORT` | `8080` | Host port for the frontend. |
| `FRONTEND_BIND_ADDRESS` | `127.0.0.1` | Host bind address; set to `0.0.0.0` only when exposing behind your own TLS/reverse proxy. |
| `API_UPSTREAM` | `http://api:8000` | Backend URL used by the frontend Nginx proxy. |
| `PROD_POSTGRES_DATA_VOLUME` | `m_entry_prod_postgres_data` | Named volume for production PostgreSQL data. |

`POSTGRES_PASSWORD` is interpolated into `DATABASE_URL` without URL encoding
in the local Compose stack, so use only URL-unreserved characters
(`A-Z`, `a-z`, `0-9`, `-`, `.`, `_`, `~`). Never commit `.env.production`.

Run the production stack from the repository root:

```bash
docker compose -p m-entry-prod --env-file .env.production \
  -f docker-compose.prod.yml pull

# Apply Alembic migrations once the database is reachable:
docker compose -p m-entry-prod --env-file .env.production \
  -f docker-compose.prod.yml run --rm api alembic upgrade head

docker compose -p m-entry-prod --env-file .env.production \
  -f docker-compose.prod.yml up -d
```

Check status and health:

```bash
docker compose -p m-entry-prod --env-file .env.production \
  -f docker-compose.prod.yml ps
```

Stop without deleting database data:

```bash
docker compose -p m-entry-prod --env-file .env.production \
  -f docker-compose.prod.yml down
```

Do not add `-v` unless you intentionally want to delete the production
database volume.

For local development, `compose.yaml` remains unchanged in behavior: the API
build uses the `development` target with reload, the frontend profiles build
locally, and `server/.env` is still the development environment file.

## 7. Deploying on Render

The M-Entry production deployment uses Render's Git-backed Docker Web Service for
the backend and Render's Git-backed Static Site for the frontend. Existing Render
PostgreSQL is reused as the managed database. For step-by-step guides using those
service types, see [Manual Render Backend Deployment](deployment/render-backend-manual.md)
and [Manual Render Frontend Deployment](deployment/render-frontend-manual.md).

Render also supports image-backed services through **New > Web Service > Existing
Image** (or the equivalent Blueprint/API configuration). Render does **not**
automatically redeploy an image-backed service when a new image is pushed to
GHCR, and this repository does not configure a Render deploy hook.

Create two separate Render Web Services (or one backend Web Service and one
frontend Web Service) using the published images. Render requires `linux/amd64`
images whose compressed size is under 10 GB; the workflow publishes
`linux/amd64` images.

### Backend service

| Setting | Value |
| --- | --- |
| Image URL | `ghcr.io/moses-25/m-entry-backend:v1.0.0` (or `:latest`, preferably a version tag or digest) |
| Registry credential | GitHub username + Personal Access Token with `read:packages` if the GHCR package is private |
| Health check path | `/health` |
| Pre-deploy command | `alembic upgrade head` (requires a reachable database; pre-deploy commands depend on your Render plan) or run migrations as a separate one-off job. |
| Runtime port | Use Render's default port `10000`. Render sets `PORT`, and the image binds `0.0.0.0:$PORT`; if you configure a different Render port, the image follows it automatically. |

Backend environment variables:

| Variable | Value / notes |
| --- | --- |
| `ENVIRONMENT` | `production` |
| `DEBUG` | `false` |
| `SECRET_KEY` | Strong random value of at least 32 bytes, not a placeholder. Generate with `python -c "import secrets; print(secrets.token_urlsafe(32))"`. |
| `DATABASE_SOURCE` | `local` (for Render PostgreSQL or any custom URL) or `supabase`. |
| `DATABASE_URL` | The Render PostgreSQL connection URL when `DATABASE_SOURCE=local`. `postgresql://` URLs are accepted and normalized to `postgresql+asyncpg://`; append `?sslmode=require` for external Render URLs (normalized to asyncpg's `?ssl=require`). |
| `SUPABASE_DATABASE_URL` | `postgresql+asyncpg://...` with `?ssl=require` when `DATABASE_SOURCE=supabase`. |
| `CORS_ORIGINS` | Exact frontend origin(s) allowed by FastAPI `CORSMiddleware`, comma-separated (for example `https://<frontend-service>.onrender.com`). Required when the frontend Static Site calls the backend cross-origin. |
| `CORS_ALLOW_METHODS`, `CORS_ALLOW_HEADERS` | Optional CORS allow lists; defaults cover the implemented GET endpoints and standard headers. |

Provision the PostgreSQL database separately (Render PostgreSQL, Supabase, or
another managed PostgreSQL service). The API image does not store persistent
files, so no Render disk is required. The application validates configuration
at startup and rejects production placeholder secrets.

For a step-by-step manual deployment using the Render Dashboard, an existing
Render PostgreSQL database, and the frontend Static Site, see
[Manual Render Backend Deployment](deployment/render-backend-manual.md).

### Frontend service

| Setting | Value |
| --- | --- |
| Image URL | `ghcr.io/moses-25/m-entry-frontend:v1.0.0` (or `:latest`, preferably a version tag or digest) |
| Registry credential | Same GitHub credential if the package is private |
| Health check path | `/` |
| Runtime port | Use Render's default port `10000`. The unprivileged Nginx image listens on `$PORT` (must be above `1024`). |

Frontend environment variables:

| Variable | Value / notes |
| --- | --- |
| `API_UPSTREAM` | The backend base URL **without a trailing slash**, for example `https://<backend-service>.onrender.com`. Render's private-network URL may be used if both services are in the same region. |

With the Nginx image, the browser calls the frontend origin at `/api/...` and
Nginx proxies those requests to `API_UPSTREAM`, so same-origin proxying does not
require CORS. A Render Static Site has no Nginx proxy: it calls the backend
public origin directly using the build-time `VITE_API_BASE_URL`, so the
backend's `CORS_ORIGINS` must include the Static Site origin. `VITE_API_BASE_URL`
is baked into the frontend bundle at build time; it is not a runtime Render
variable for the Nginx image.

For step-by-step Render Static Site settings, build-time environment variables,
SPA rewrite rules, and verification, see
[Manual Render Frontend Deployment](deployment/render-frontend-manual.md).

### Updating and rollbacks on Render

Render image-backed services pull the image on every deploy and do not store a
local cache of previous images.

- To deploy a new image after CI publishes it, use **Manual Deploy > Deploy
  latest reference** in the Render Dashboard.
- To deploy a specific version or digest, update the service Image URL or use
  the service deploy hook with the `imgURL` query parameter. Treat deploy hook
  URLs as secrets; do not commit them.
- Pin production services to a release tag or digest rather than relying only
  on `latest`. Render can only roll back to an image/digest that remains
  available in GHCR.

## 8. Required GitHub configuration and security notes

- GitHub Actions must be enabled for the repository; the workflow declares the
  required permissions explicitly (`contents: read`, `packages: write`).
- No personal access token is needed for GHCR publishing; `GITHUB_TOKEN` is
  used. A token with `read:packages` is needed only for humans or external
  platforms pulling private packages.
- After the first workflow run, verify the two packages under the repository's
  **Packages** section. The OCI source label links them to this repository. If
  the packages are private, configure read credentials on Render or on any
  server using `docker login ghcr.io`; change package visibility only if you
  intentionally want public pulls.
- Ensure the repository default branch is `main` (the `latest` tag and release
  validation rules depend on it).
- Do not commit `.env`, `.env.production`, or real credentials. Build contexts
  exclude env files through the existing `.dockerignore` files.
- For production, use a release tag or digest reference and enable branch
  protection so changes reach `main` through pull request validation.
