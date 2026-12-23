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
- `/api` and `/api/...` are reverse-proxied to `http://api:8000` with the `/api`
  prefix removed.
- Paths such as `/apiary` are not proxied because the location matching is
  segment-aware.

The production container listens on port `8080` and includes a health check
against `http://127.0.0.1:8080/`. In Compose it waits for the API health check
before starting, and Nginx resolves the `api` upstream through the Compose
network.

To build the production image directly without starting Compose services:

```bash
docker build --target production --build-arg VITE_API_BASE_URL=/api -t m-entry-frontend ./client
```

Running that image outside Compose still requires an `api` host reachable on the
same Docker network because the Nginx configuration proxies `/api` to
`http://api:8000`. Use the Compose command above for the complete local stack.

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

## Deployment note

Vercel remains a possible frontend hosting option. The Docker production server
is another supported serving method; this setup does not remove the Vercel
option or make the final deployment choice. The Docker production image assumes
the backend is reachable as `api:8000` inside the Compose network.
