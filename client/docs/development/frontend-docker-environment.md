# Frontend Docker Environment

The frontend has two Docker workflows:

- `frontend-dev` runs Vite with hot module replacement and a bind-mounted source tree.
- `frontend` builds the production bundle and serves it with Nginx.

Both workflows use the existing `postgres` and `api` Compose services and the
default Compose network. The backend services and the optional `pgadmin` profile
are unchanged. The frontend profiles are opt-in, so the existing backend-only
Compose commands continue to work as before.

## Prerequisites

Complete the existing [`server/.env` setup](../../../docs/development/docker-development.md#initial-environment-setup)
before starting either frontend profile. The frontend services wait for the API
health check, and the API waits for PostgreSQL.

The default host ports are:

| Variable | Default | Used by |
| --- | ---: | --- |
| `FRONTEND_DEV_PORT` | `5173` | `frontend-dev`, including HMR |
| `FRONTEND_PORT` | `8080` | `frontend` production server |
| `API_PORT` | `8000` | Direct API access |

If a port is already in use, change the matching variable in `server/.env`, or
set it in the shell before running Compose. The frontend host ports are bound to
`127.0.0.1`.

## Development with Docker

From the repository root, start the frontend development service:

```bash
docker compose --env-file server/.env --profile frontend-dev up --build frontend-dev
```

Open `http://127.0.0.1:5173` in a browser, or use the configured
`FRONTEND_DEV_PORT`.

The container runs Vite on `0.0.0.0:5173`. The source directory `./client` is
mounted into `/app`, while an anonymous volume preserves the container's
`/app/node_modules` directory so host dependencies do not replace the installed
container dependencies. Vite hot module replacement receives the published host
port through `DEV_HMR_CLIENT_PORT`.

The development proxy targets the Compose API service at `http://api:8000` using
the Node-side `DEV_API_PROXY_TARGET` variable. It is not a `VITE_*` variable and
is not exposed to browser code. The proxy keeps the existing `/api` prefix
stripping behavior:

- `/api/health` -> `http://api:8000/health`
- `/api/ready?check=database` -> `http://api:8000/ready?check=database`

Source edits under `client/src` are reflected through the bind mount and HMR. If
you change `client/package.json` or `client/package-lock.json`, rebuild and
recreate the development service so the image and its dependency volume are
updated:

```bash
docker compose --env-file server/.env --profile frontend-dev up --build --force-recreate --renew-anon-volumes frontend-dev
```

Stop and remove the development frontend container without removing database
volumes:

```bash
docker compose --env-file server/.env --profile frontend-dev stop frontend-dev
docker compose --env-file server/.env --profile frontend-dev rm frontend-dev
```

The plain `docker compose --env-file server/.env down` command removes the active
Compose services and their network while preserving the named PostgreSQL and
pgAdmin volumes. Do not add `-v` unless you intentionally want to delete those
volumes and their data.

## Production serving with Docker

Build and start the production frontend service:

```bash
docker compose --env-file server/.env --profile frontend up --build -d frontend
```

Open `http://127.0.0.1:8080`, or use the configured `FRONTEND_PORT`.

The production build receives `VITE_API_BASE_URL` as a Docker build argument.
`client/.env` is excluded by `client/.dockerignore`, so the Docker build does not
read it automatically. Pass the value through the shell (or set it for Compose
in `server/.env`) to override the `/api` default explicitly:

```bash
VITE_API_BASE_URL=/api docker compose --env-file server/.env --profile frontend up --build -d frontend
```

The production image is a multi-stage build. Node.js 22 installs dependencies
with `npm ci` and runs `npm run build`; the resulting `dist/` files are copied
into an unprivileged Nginx image. The final image does not include Node.js,
`node_modules`, source files, or development environment files.

Nginx serves the SPA with the following behavior:

- Hashed files under `/assets/` use long-lived immutable caching.
- `index.html` and SPA fallback responses use no-cache headers.
- Unknown non-API routes fall back to `index.html` for client-side routing.
- Missing files under `/assets/` return `404` instead of `index.html`.
- `/api` and `/api/...` are reverse-proxied to the configured `API_UPSTREAM`
  (default `http://api:8000`) with the `/api` prefix removed. `client/nginx.conf`
  is rendered from the Nginx template directory at container startup using the
  `PORT` and `API_UPSTREAM` environment variables.
- Paths such as `/apiary` are not proxied because the location matching is
  segment-aware.

The production container listens on `${PORT}` (default `8080`) and includes a
health check against `http://127.0.0.1:${PORT}/`. In Compose it waits for the
API health check before starting, and Nginx resolves the default `api` upstream
through the Compose network.

To build the production image directly without starting Compose services:

```bash
docker build --target production --build-arg VITE_API_BASE_URL=/api -t m-entry-frontend ./client
```

Running that image outside Compose without an `api` host on the same Docker
network requires setting `API_UPSTREAM` to a reachable backend URL (for example
`API_UPSTREAM=https://api.example.com`) and optionally `PORT`. Use the Compose
command above for the complete local stack.

### Verified production serving behavior

The production image and live Nginx serving behavior were verified with
`docker build --target production --build-arg VITE_API_BASE_URL=/api` and a
running container. The observed behavior matches the configuration contract:

| Request | Result |
| --- | --- |
| `/`, `/events/evt-rooftop-sessions`, `/app/tickets`, `/does-not-exist`, `/apiary` | `200 text/html` with `Cache-Control: no-cache, no-store, must-revalidate` (SPA fallback via `index.html`) |
| `/index.html` | `200 text/html` with `Cache-Control: no-cache, no-store, must-revalidate` |
| Hashed `/assets/*` files | `200` with `Cache-Control: public, max-age=31536000, immutable` |
| Missing `/assets/*` file | `404` (never `index.html`) |
| `/api/health` | Proxied to upstream `/health`, preserving the query string (for example `/api/ready?check=database` -> `/ready?check=database`) |
| `/api` and `/api/` | Proxied to upstream `/` |
| `/apiary` | Served as an SPA route, not proxied |

`client/src/api/productionServing.test.js` guards these configuration boundaries
without requiring Docker in CI. Live container checks remain the verification
for Nginx behavior and Compose networking.

Stop and remove the production frontend container:

```bash
docker compose --env-file server/.env --profile frontend stop frontend
docker compose --env-file server/.env --profile frontend rm frontend
```

## Build-time versus runtime configuration

| Variable | Evaluated | Scope | Default |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Build time and local development | Public browser configuration embedded in the bundle | `/api` |
| `DEV_API_PROXY_TARGET` | Dev server runtime | Node-side Vite proxy target; never exposed to browser code | `http://127.0.0.1:8000` locally; `http://api:8000` in Compose |
| `DEV_HMR_CLIENT_PORT` | Dev server runtime | Node-side HMR client port; used when the browser connects through a published host port | Unset locally; `FRONTEND_DEV_PORT` in Compose |
| `PORT` | Production container runtime | Port Nginx listens on inside the production container | `8080`; Render provides its own `PORT` |
| `API_UPSTREAM` | Production container runtime | Backend base URL for the Nginx `/api` proxy; no trailing slash | `http://api:8000` |
| `FRONTEND_DEV_PORT` | Compose interpolation | Host port mapped to the development container's port `5173` | `5173` |
| `FRONTEND_PORT` | Compose interpolation | Host port mapped to the production container's port `8080` | `8080` |

`VITE_API_BASE_URL` defaults to the same-origin path `/api`, so normal browser
requests go through the Vite or Nginx proxy and API requests stay on the same
origin. Do not set it to a Docker-internal address such as `http://api:8000`
because the browser resolves it on the host, not inside the Compose network.
All `VITE_*` values are public.

The local (non-Docker) Vite development server keeps its default proxy target
`http://127.0.0.1:8000`. Docker development uses `DEV_API_PROXY_TARGET` instead,
so the Docker-only service address never becomes part of the browser bundle.

Because the default `/api` proxy keeps browser requests same-origin, these Docker
workflows do not require CORS changes in the API container. If you later set an
absolute `VITE_API_BASE_URL` that calls the API cross-origin, configure the API's
CORS allowlist for the frontend origin when that backend configuration is
supported. `FRONTEND_URL` does not need to be changed for the same-origin proxy.

## Deployment path

### Chosen path: Docker Compose container hosting

The chosen frontend deployment path is the `frontend` Compose profile: a
production Vite build baked into the unprivileged Nginx image, served on
container port `8080` (published on `127.0.0.1:${FRONTEND_PORT:-8080}`). This
path is verified end to end for static serving, SPA fallback, cache headers, and
same-origin `/api` proxying to the Compose `api` service. It keeps browser
requests same-origin, so no browser CORS changes are required for the current
FastAPI application.

The frontend container assumes the backend is reachable at `api:8000` on the
same Compose network by default. In a hosted container environment, set
`API_UPSTREAM` to the backend URL (and leave `PORT` to the platform or set it
above `1024`); TLS termination and public API reachability are provided by the
hosting platform. The repository does not include production secrets or
host-specific infrastructure configuration. Published GHCR images and
production deployment steps are documented in [DevOps](../../../docs/DEVOPS.md).

### Alternative: Vercel source deployment

Vercel remains a possible alternative for deploying the frontend directly from
repository source. It is **not** the chosen path and is **not** verified by the
Docker checks above:

- Vercel builds from `client/` as a Vite project; it does not run the
  `client/Dockerfile`, `client/nginx.conf`, or the `frontend` Compose service.
- BrowserRouter deep links require Vercel's Vite SPA fallback or an explicit
  rewrite to `/index.html` that does not swallow API routes.
- There is no `api:8000` Compose upstream on Vercel. `VITE_API_BASE_URL` must be
  set at build time to a reachable public FastAPI URL (or Vercel must provide a
  same-origin rewrite/proxy for `/api` to that backend). Docker-internal hostnames
  such as `http://api:8000` are invalid for browser requests.
- For cross-origin API calls, configure the backend `CORS_ORIGINS` setting with
  the deployed frontend origin. FastAPI `CORSMiddleware` is wired in
  `server/app/main.py`; the Render Static Site deployment path uses the same
  cross-origin CORS configuration (`VITE_API_BASE_URL` points at the backend
  origin, and `CORS_ORIGINS` must include the exact frontend origin).
- `DEV_API_PROXY_TARGET`, `DEV_HMR_CLIENT_PORT`, and `FRONTEND_PORT` are
  Node-side development or Compose interpolation settings and have no effect on
  Vercel source builds.

### Runtime configuration boundary

`VITE_API_BASE_URL` is a **build-time** public setting embedded in the browser
bundle for both deployment paths. The production Nginx configuration does not
inject runtime environment variables into `index.html`, so changing the API base
URL requires a rebuild and redeploy. Never put secrets, private keys, or server
credentials in `VITE_*` variables or Docker build arguments.

The FastAPI backend remains authoritative for authorization, validation,
payments, and ticket validity. At the time of this verification, the backend
defines only `/`, `/health`, and `/ready`; the remaining frontend workflows use
documented in-memory mocks and must not be treated as live integrations. See
[FastAPI Integration Status](../../../docs/development/fastapi-integration-status.md)
for the complete list of missing backend contracts.
