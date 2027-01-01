# M-Entry Frontend

M-Entry is a web-based event ticketing and management platform for event organisers, attendees, and entry staff. It brings together public event discovery, organizer event and ticket-tier management, checkout, ticket wallets, and usher check-in.

The frontend is the React single-page application for M-Entry. It provides:

- Public event discovery and event detail pages.
- Registration, login, and role-aware workspace navigation.
- Organizer event, ticket-tier, and order/attendee views.
- Checkout and ticket-wallet views.
- Usher check-in views.
- A dashboard card that reports live FastAPI `/health` and `/ready` status.

> **Current implementation boundary:** the only live backend integration in the frontend is the dashboard health/readiness card. Authentication, organizations, events, ticket tiers, public events, checkout/payment, orders, tickets, and check-in currently use clearly labelled in-memory mock services. Simulated payment confirmation, ticket issuance, and QR credentials are not production backend functionality. See [FastAPI Integration Status](../docs/development/fastapi-integration-status.md) for the verified boundary.

## Table of Contents

- [Technology Stack](#technology-stack)
- [High-Level Architecture](#high-level-architecture)
- [Prerequisites](#prerequisites)
- [Local Development Without Docker](#local-development-without-docker)
- [Running With Docker](#running-with-docker)
- [Frontend Architecture](#frontend-architecture)
- [Routing and Application Journeys](#routing-and-application-journeys)
- [Design System](#design-system)
- [Root-Level Developer Workflow](#root-level-developer-workflow)
- [Troubleshooting](#troubleshooting)
- [Additional Documentation](#additional-documentation)

## Technology Stack

| Area | Implemented technology |
| --- | --- |
| UI runtime | React `19.3.1` |
| Routing | React Router `7.18.8` (`react-router`) |
| Language | JavaScript (ES modules, JSX); no TypeScript configuration |
| Build tool | Vite `8.4.0` with `@vitejs/plugin-react` |
| Styling | Tailwind CSS `4.3.5` via `@tailwindcss/vite` |
| QR rendering | `qrcode.react` `^4.2.0` |
| Linting | Oxlint `1.94.0` |
| Unit tests | Node.js built-in test runner (`node --test`) |
| DOM tests | Vitest `5.1.2`, `jsdom`, `@testing-library/react`, `@testing-library/dom` |
| Production web server | Nginx unprivileged `1.27-alpine` |
| Container build | Multi-stage Dockerfile on `node:22-alpine` and `nginxinc/nginx-unprivileged:1.27-alpine` |

There is no global state library. Application state is provided by React context providers and feature-local hooks. The frontend is plain JavaScript rather than TypeScript.

## High-Level Architecture

```text
client/
├── index.html                     Vite HTML entry
├── src/
│   ├── main.jsx                   React root render
│   ├── index.css                  Tailwind v4 entry, design tokens, base styles
│   ├── app/
│   │   ├── providers/AppProviders.jsx
│   │   └── router/AppRouter.jsx, routes.jsx
│   ├── api/                       Centralized Fetch client and API base URL config
│   ├── components/                Shared UI primitives
│   └── features/                  Feature pages, providers, hooks, mock services
├── public/                        favicon.svg, icons.svg
├── Dockerfile                     development, build, production stages
├── .dockerignore                  Docker build-context exclusions
├── nginx.conf                     production SPA serving and /api proxy
└── docs/development/              frontend-specific configuration/testing/Docker guides
```

At runtime:

1. `client/src/main.jsx` mounts the React tree.
2. `AppProviders` wraps the app with `AuthProvider` and `OrganizationProvider`.
3. `AppRouter` creates a `BrowserRouter` and renders the declarative route table from `src/app/router/routes.jsx`.
4. Protected and capability-gated routes control frontend navigation. These guards are usability controls only; the backend remains authoritative for authorization.
5. API requests go through `client/src/api/client.js`. With the default `VITE_API_BASE_URL=/api`, browser requests are same-origin and are sent to the API by the Vite development proxy or the production Nginx reverse proxy.
6. The dashboard's backend status card calls the real `/health` and `/ready` endpoints. All other feature workflows use documented in-memory mock services and clear on reload.

See [Frontend Architecture](#frontend-architecture) for directory responsibilities.

## Prerequisites

- **Node.js:** `^20.19.0 || >=22.12.0` (from `client/package.json`). Node 22 is recommended and is pinned in `client/.nvmrc`; CI and the Docker image use Node 22.
- **npm:** installed with Node.js. The repository commits `client/package-lock.json` and uses npm commands.
- **Git:** for cloning and branch management.
- **Docker Engine and Docker Compose v2:** optional, only needed for the Docker workflows in [Running With Docker](#running-with-docker).

Check your versions:

```bash
node --version
npm --version
git --version
docker --version
docker compose version
```

## Local Development Without Docker

Run the commands in this section from `client/` unless stated otherwise.

### 1. Clone and enter the frontend directory

This repository contains the frontend in `client/` alongside the backend in `server/`:

```bash
git clone https://github.com/moses-25/M-Entry.git
cd M-Entry/client
```

### 2. Install dependencies

```bash
npm ci
```

`npm ci` installs the exact dependency versions from `package-lock.json`. Use `npm install` only when intentionally changing dependencies and updating the lockfile.

### 3. Configure environment variables (optional)

The frontend reads public build-time configuration from `VITE_API_BASE_URL` and Node-side development proxy settings from `DEV_API_PROXY_TARGET` and `DEV_HMR_CLIENT_PORT`.

```bash
cp .env.example .env
```

`client/.env` is ignored by Git. Copying it is optional because the default `VITE_API_BASE_URL` is already `/api`; create `.env` if you need to override a value.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `/api` | Base URL for all browser API requests. Accepts a single-slash path such as `/api` or an absolute `http://`/`https://` URL. Query strings and fragments are rejected. |
| `DEV_API_PROXY_TARGET` | No | `http://127.0.0.1:8000` | Node-side Vite development proxy target. Docker Compose sets this to `http://api:8000`. Never exposed to browser code. |
| `DEV_HMR_CLIENT_PORT` | No | Unset | Node-side HMR client port when the browser connects through a published host port. Docker Compose sets this from `FRONTEND_DEV_PORT`. |

All `VITE_*` values are embedded in the browser bundle and are therefore public. Never put secrets, private keys, or server credentials in `VITE_*` variables or Docker build arguments. See [Frontend Environment Configuration](docs/development/frontend-environment-configuration.md) for the configuration boundary and API client usage.

### 4. Start the Vite development server

```bash
npm run dev
```

Open `http://localhost:5173`.

The development server proxies requests matching `/api`, `/api/...`, and `/api?...` to `DEV_API_PROXY_TARGET` (default `http://127.0.0.1:8000`) and strips the `/api` prefix:

- `/api/health` → `http://127.0.0.1:8000/health`
- `/api/ready?check=database` → `http://127.0.0.1:8000/ready?check=database`

### 5. Run quality checks and builds

```bash
# Lint with Oxlint
npm run lint

# Node built-in unit and mock-service tests
npm run test:unit

# Vitest + jsdom DOM/component/workflow tests
npm run test:dom

# Run both test layers
npm test

# Production bundle into client/dist/
npm run build

# Preview the built production bundle locally
npm run preview
```

The frontend CI workflow in `.github/workflows/frontend-ci.yml` runs `npm ci`, `npm run lint`, `npm test`, and `npm run build` for pushes and pull requests targeting `main`. It does not publish images or deploy the application.

See [Frontend Testing](docs/development/frontend-testing.md) for the test layers, covered workflows, and limitations.

### How the frontend communicates with the backend

By default, `VITE_API_BASE_URL=/api`, so browser code requests a same-origin path. The Vite development server (or production Nginx) forwards `/api` requests to the FastAPI service and removes the `/api` prefix. The API client is centralized in `client/src/api` and supports `get`, `post`, `put`, `patch`, `delete`, and `request` methods with normalized `ApiError` failures.

The current FastAPI application exposes routes at the backend root (`/`, `/health`, `/ready`). The frontend currently consumes only `/health` and `/ready` through the dashboard backend status card; all other workflows use mock services. The API client intentionally does not attach tokens, store sessions, retry requests, or implement offline scanning.

If you run the API locally on port `8000`, the default Vite proxy works without any frontend environment override. If you set an absolute cross-origin `VITE_API_BASE_URL`, configure the backend `CORS_ORIGINS` setting with that frontend origin; the FastAPI application wires `CORSMiddleware` for explicitly configured origins.

## Deploying to Render Static Site

The repository-root `render.yaml` defines a Render Static Site named `m-entry-frontend`. The equivalent Render Dashboard settings are:

| Setting | Value |
| --- | --- |
| Root Directory | `client` |
| Runtime | Static Site |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Node Version | `22.22.0` (set via `NODE_VERSION`) |
| Rewrite Rule | `/*` → `/index.html` (Rewrite) |

`VITE_API_BASE_URL` is a **build-time** setting. Set it in the Render Static Site environment to the public backend origin, without a trailing slash or `/api` path:

```text
VITE_API_BASE_URL=https://<backend-service>.onrender.com
```

The FastAPI service exposes `/health` and `/ready` at its root, so the frontend appends those paths directly to `VITE_API_BASE_URL`. Do not use the default `/api` value on a Render Static Site: the site has no `/api` reverse proxy, and the catch-all SPA rewrite would return `index.html` for API requests. Changing `VITE_API_BASE_URL` requires a redeploy so the new value is embedded in the bundle.

The `/*` rewrite handles React Router deep links while Render continues to serve existing files (including hashed `/assets/*` files) directly. The rewrite applies only to the Render Static Site; local Vite development keeps its `/api` proxy, and the Docker/Nginx frontend keeps its same-origin `/api` proxy.

Cross-origin browser requests from the Static Site to the Render API require backend CORS support. Configure the backend `CORS_ORIGINS` setting with the exact Static Site origin; the FastAPI application wires `CORSMiddleware` for explicitly configured origins without allowing credentials. The frontend retains its existing boundary: only the dashboard health/readiness card calls the live backend, while all other workflows remain clearly labelled in-memory mock services. See the repository-root `render.yaml` and [Frontend Environment Configuration](docs/development/frontend-environment-configuration.md) for details.

## Running With Docker

The repository root contains `compose.yaml`. Frontend Docker workflows use two opt-in Compose profiles that share the existing `postgres` and `api` services:

- `frontend-dev` — Vite development server with Hot Module Replacement.
- `frontend` — multi-stage production build served by Nginx.

Both frontend services depend on the `api` service becoming healthy, and `api` depends on PostgreSQL becoming healthy. The frontend profiles are opt-in and do not change the default backend-only Compose workflow.

### Prerequisites and environment setup

Run Compose commands from the repository root. First create and configure `server/.env`; Compose requires the backend variables and the frontend profile depends on the API starting successfully:

```bash
cp server/.env.example server/.env
```

Edit `server/.env` and replace every `CHANGE_ME` value with local-only credentials. `SECRET_KEY` must be at least 32 bytes; generate one with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

`server/.env` is ignored by Git and must never be committed. See [Backend Environment Configuration](../docs/development/environment-configuration.md) and [Docker Development Environment](../docs/development/docker-development.md) for the full backend variable reference and migration setup.

### Development profile (`frontend-dev`)

What it does:

- Builds the `development` stage of `client/Dockerfile` on `node:22-alpine`.
- Runs Vite with `npm run dev -- --host 0.0.0.0 --port 5173 --strictPort`.
- Bind-mounts `./client` into `/app` so source edits under `client/src` are reflected through the bind mount and HMR.
- Uses an anonymous `/app/node_modules` volume so host `node_modules` do not replace the dependencies installed in the container.
- Proxies `/api` to the Compose API service via `DEV_API_PROXY_TARGET=http://api:8000` and strips the `/api` prefix. This is a Node-side setting and is not exposed to browser code.
- Passes the published host port to Vite through `DEV_HMR_CLIENT_PORT="${FRONTEND_DEV_PORT:-5173}"`.
- Exposes `127.0.0.1:${FRONTEND_DEV_PORT:-5173}:5173` on the host.
- Checks health with Node `fetch('http://127.0.0.1:5173/')`.

Start the development environment from the repository root:

```bash
docker compose --env-file server/.env --profile frontend-dev up --build frontend-dev
```

Open `http://127.0.0.1:5173`, or the configured `FRONTEND_DEV_PORT`.

If you change `client/package.json` or `client/package-lock.json`, rebuild and recreate the service so the image and anonymous dependency volume are refreshed:

```bash
docker compose --env-file server/.env --profile frontend-dev up --build --force-recreate --renew-anon-volumes frontend-dev
```

Stop and remove the development frontend container without removing database volumes:

```bash
docker compose --env-file server/.env --profile frontend-dev stop frontend-dev
docker compose --env-file server/.env --profile frontend-dev rm frontend-dev
```

### Production profile (`frontend`)

What it does:

- Builds the `build` stage on `node:22-alpine`, installs dependencies with `npm ci`, accepts `VITE_API_BASE_URL` as a build argument (default `/api`), and runs `npm run build`.
- Copies the built `dist/` files into the `production` stage based on `nginxinc/nginx-unprivileged:1.27-alpine`. The final image does not include Node.js, `node_modules`, source files, or development environment files.
- Serves the SPA on container port `8080`, published on `127.0.0.1:${FRONTEND_PORT:-8080}`.
- Uses `client/nginx.conf` for SPA routing: unknown non-API routes fall back to `index.html`, while missing `/assets/*` files return `404`.
- Sends no-cache headers for `index.html` and SPA fallback responses; hashed `/assets/*` files use `Cache-Control: public, max-age=31536000, immutable`.
- Reverse-proxies `/api` and `/api/...` to `http://api:8000/` with the `/api` prefix removed, preserving query strings. Segment-aware matching ensures `/apiary` remains a normal SPA route.
- Checks health with `wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1`.

Build and start the production environment from the repository root:

```bash
docker compose --env-file server/.env --profile frontend up --build -d frontend
```

Open `http://127.0.0.1:8080`, or the configured `FRONTEND_PORT`.

To override the build-time API base URL through the shell:

```bash
VITE_API_BASE_URL=/api docker compose --env-file server/.env --profile frontend up --build -d frontend
```

`client/.env` is excluded from the Docker build context by `client/.dockerignore`, so it is not read automatically during an image build. `VITE_API_BASE_URL` is embedded at build time; changing it requires a rebuild and redeploy. Do not set it to a Docker-internal address such as `http://api:8000`, because the browser resolves the URL on the host, not inside the Compose network.

Build the production image directly without starting Compose services:

```bash
docker build --target production --build-arg VITE_API_BASE_URL=/api -t m-entry-frontend ./client
```

Running that image outside Compose still requires an `api` host reachable on the same Docker network because Nginx proxies `/api` to `http://api:8000`.

Stop and remove the production frontend container:

```bash
docker compose --env-file server/.env --profile frontend stop frontend
docker compose --env-file server/.env --profile frontend rm frontend
```

### Check status, view logs, and stop the stack

From the repository root:

```bash
# Show running services and health status for a profile
docker compose --env-file server/.env --profile frontend-dev ps
docker compose --env-file server/.env --profile frontend ps

# Follow frontend logs
docker compose --env-file server/.env --profile frontend-dev logs -f frontend-dev
docker compose --env-file server/.env --profile frontend logs -f frontend

# Follow all active service logs
docker compose --env-file server/.env logs -f

# Stop and remove the active Compose services and network (named database volumes are preserved)
docker compose --env-file server/.env down
```

Do not add `-v` to `docker compose down` unless you intentionally want to delete the named PostgreSQL and pgAdmin volumes and their data.

### Ports and environment variables

| Variable | Default | Used by | Notes |
| --- | ---: | --- | --- |
| `FRONTEND_DEV_PORT` | `5173` | `frontend-dev` | Host port mapped to container port `5173`; also supplied as the HMR client port. |
| `FRONTEND_PORT` | `8080` | `frontend` | Host port mapped to Nginx container port `8080`. |
| `API_PORT` | `8000` | `api` | Host port for direct API access; the frontend proxies to `api:8000` inside Compose. |
| `POSTGRES_PORT` | `5432` | `postgres` | Host port for local PostgreSQL access. |
| `VITE_API_BASE_URL` | `/api` | browser bundle / build | Build-time public setting embedded in the frontend bundle. |
| `DEV_API_PROXY_TARGET` | `http://127.0.0.1:8000` locally; `http://api:8000` in Compose | Vite dev server | Node-side proxy target; never exposed to browser code. |
| `DEV_HMR_CLIENT_PORT` | Unset locally; `FRONTEND_DEV_PORT` in Compose | Vite dev server | Node-side HMR client port. |

Frontend host ports and database/API ports are bound to `127.0.0.1` by default. Change the matching variable in `server/.env` (or export it in the shell) if a port is already in use.

For complete Docker behavior, deployment-path notes, and build-time/runtime configuration boundaries, see [Frontend Docker Environment](docs/development/frontend-docker-environment.md).

## Frontend Architecture

The following directories exist in `client/src`:

| Path | Responsibility |
| --- | --- |
| `src/app/providers/` | Top-level React providers: `AuthProvider` and `OrganizationProvider`. |
| `src/app/router/` | `BrowserRouter`, route table (`routes.jsx`), route focus management, and route integration tests. |
| `src/api/` | Centralized API client, `VITE_API_BASE_URL` validation/normalization, `ApiError`, and API client unit tests. |
| `src/components/` | Shared UI primitives: `Alert`, `Badge`, `Button`/`ButtonLink`, `Card`, `Container`, `FormField`, `Input`, `Select`, `SkipLink`, `Spinner`, and `Textarea`, plus shared component tests. |
| `src/features/` | Feature modules listed below. Each contains its pages, feature-local hooks/context, presentation/validation helpers, and mock services where no backend contract exists. |
| `src/index.css` | Global stylesheet: Google Fonts import, Tailwind CSS v4 import, `@theme` design tokens, base styles, focus ring, reduced-motion rules. |
| `public/` | Static assets served from the site root (`favicon.svg`, `icons.svg`). |

Feature directories currently present:

- `features/app-shell` — protected workspace shell, sidebar navigation, capability guards, dashboard, workspace role resolution.
- `features/auth` — login/register pages, protected route guard, in-memory mock authentication and session.
- `features/checkin` — assigned check-in event list/detail, mock scan submission and result presentation, online-status hook.
- `features/checkout` — checkout page, validation, mock checkout/payment state and payment presentation.
- `features/events` — organizer event list/detail/form, event lifecycle actions, ticket-tier pages/forms, validation/presentation, mock event and tier stores.
- `features/integration` — live backend health/readiness card and API integration helpers.
- `features/landing` — public landing page entry point.
- `features/not-found` — catch-all not-found page.
- `features/orders` — organizer orders/attendees view backed by mock data.
- `features/organizations` — organization switcher/provider, mock memberships and role context.
- `features/public` — public event list/detail pages backed by mock published events.
- `features/tickets` — attendee ticket wallet and ticket detail with demo QR credential rendering.

There are currently **no** `src/context`, `src/hooks`, `src/assets`, or `src/styles` directories. Contexts and hooks live inside the relevant feature directories (for example `features/auth/authContext.js`, `features/organizations/organizationContext.js`, and `features/app-shell/useWorkspace.js`). Global styling and design tokens live in `src/index.css`.

## Routing and Application Journeys

Routes are defined in `client/src/app/router/routes.jsx` using React Router. Route guards (`ProtectedRoute`, `OrganizerRoute`, `CapabilityRoute`) control client-side navigation and presentation only; they are not a backend security boundary.

| Route | Component / guard | Current behavior and data source |
| --- | --- | --- |
| `/` | `LandingPage` | Public landing page with links to discovery and sign-in. Static placeholder UI for the full attendee home/discovery experience. |
| `/events` | `PublicEventListPage` | Public event discovery backed by in-memory mock published events. |
| `/events/:eventId` | `PublicEventDetailPage` | Public event detail backed by mock data; links to checkout. |
| `/events/:eventId/checkout` | `CheckoutPage` | Mock checkout and pending payment state; does not process real payments or issue real tickets. |
| `/login` | `LoginPage` | Mock authentication with demo accounts; session is in memory and clears on reload. |
| `/register` | `RegisterPage` | Mock registration against the in-memory auth service. |
| `/app` | `ProtectedRoute` → `AppShell` → `DashboardPage` | Requires a mock authenticated session. Shows account/workspace info, organization switching, and the **live** backend health/readiness status card. |
| `/app/tickets` | `CapabilityRoute capability="personalTickets"` → `TicketWalletPage` | Mock ticket wallet for an attendee workspace. |
| `/app/tickets/:ticketId` | `CapabilityRoute capability="personalTickets"` → `TicketDetailPage` | Mock ticket detail. Renders a clearly labelled demo QR credential; not valid for entry. |
| `/app/check-in` | `CapabilityRoute capability="assignedCheckIn"` → `CheckInEventsPage` | Mock usher assignments. |
| `/app/check-in/:eventId` | `CapabilityRoute capability="assignedCheckIn"` → `CheckInEventPage` | Mock manual scan submission and mock result. Camera decoding and offline scan synchronization are not implemented; offline scanning is disabled. |
| `/app/events` | `OrganizerRoute` → `EventListPage` | Mock organizer event list for the active organization. |
| `/app/events/new` | `OrganizerRoute` → `EventFormPage` | Mock event creation form. |
| `/app/events/:eventId` | `OrganizerRoute` → `EventDetailPage` | Mock event detail and lifecycle actions. |
| `/app/events/:eventId/edit` | `OrganizerRoute` → `EventFormPage` | Mock event edit form. |
| `/app/events/:eventId/ticket-tiers` | `OrganizerRoute` → `TicketTiersPage` | Mock ticket categories, pricing, quantities, and sale windows. |
| `/app/orders` | `OrganizerRoute` → `OrdersPage` | Mock organizer orders and attendees view. |
| `*` | `NotFoundPage` | Catch-all not-found page. |

### Live integration versus mock behavior

- **Live backend integration:** `features/integration/backendIntegration.js` calls `GET /health` and `GET /ready` through the centralized API client. `GET /health` confirms the API process responds; `GET /ready` confirms database connectivity and treats the documented `503 {status: "not_ready", database: "unavailable"}` response as “Not ready”.
- **Authentication/session:** implemented with `mockAuth.js` and `mockSession.js`. Demo accounts cover attendee, owner, manager, and usher roles. No tokens or credentials are persisted; reload clears the session.
- **Organizations, events, ticket tiers, public events, checkout/payment, orders, tickets, and check-in:** implemented with labelled in-memory mock services. Data and edits clear on reload.
- **Payments and tickets:** payment status is never inferred from browser actions, and mock payment confirmation does not issue real backend tickets. The QR code in the ticket detail page renders a demo payload and is explicitly labelled as not valid for entry.
- **Not implemented:** real backend auth/session endpoints, organization/event/order/payment/ticket APIs, payment provider callbacks, camera QR decoding, and offline scan queue/synchronization.

Pending backend contracts for each feature are documented under `docs/development/pending-*/README.md` and summarized in [FastAPI Integration Status](../docs/development/fastapi-integration-status.md).

## Design System

The visual system is implemented in `client/src/index.css` using Tailwind CSS v4 and CSS custom properties declared in the `@theme` block. The authoritative design standard is [M-Entry UI/UX Design and Frontend Implementation Guidelines](M-ENTRY-UI-UX-DESIGN-GUIDELINES.md); refer to that document for the full design rules rather than duplicating it here.

### Colour tokens

| Purpose | Token examples |
| --- | --- |
| Brand colours | `--color-brand-midnight: #030407`, `--color-brand-cobalt: #1558C9`, `--color-brand-lime: #D4FF24` |
| Text | `--color-text-primary: #F4F4F5`, `--color-text-inverse: #030407`, `--color-text-muted: #A1A1AA`, `--color-white: #FFFFFF` |
| Surfaces and borders | `--color-surface-primary: #030407`, `--color-surface-card: #111318`, `--color-surface-raised: #181A20`, `--color-border-subtle: #292B31` |
| Semantic states | `--color-success`, `--color-warning`, `--color-danger`, `--color-info`, plus dedicated badge/danger surface tokens |
| Focus ring | `--focus-ring-color: #D4FF24`, `--focus-ring-width: 2px`, `--focus-ring-offset: 2px` |

Components consume tokens through Tailwind utilities such as `bg-(--color-surface-primary)` or plain CSS `var(...)` rather than scattering raw hex values.

### Typography

- Display font: **Barlow Condensed** (weights 800/900), loaded from Google Fonts, with `Arial Narrow`/Arial fallbacks.
- Body font: **Space Grotesk** (weights 400–700), with `system-ui`/sans-serif fallbacks.
- Fixed type scale tokens `--text-xs` through `--text-7xl`.
- Fluid display tokens `--text-display-sm`, `--text-display-md`, and `--text-display-lg` implemented with `clamp()` and covered by `src/index.css.test.js`.
- Headings use the display font; body and form controls use the body font.

### Shared components and styling conventions

- Shared primitives live in `client/src/components/` and are re-exported from `components/index.js`.
- Tailwind CSS v4 is wired through `@tailwindcss/vite` in `client/vite.config.js`; `src/index.css` imports `tailwindcss` and declares project tokens in `@theme`.
- Accessibility conventions include semantic headings and landmarks, `SkipLink`, programmatically associated form labels/errors/descriptions in `FormField`, keyboard-operable controls, visible `:focus-visible` outlines, status not conveyed by colour alone, and `prefers-reduced-motion` handling in the global stylesheet.
- Responsive conventions follow the design guidelines and verify layouts across mobile, tablet, laptop, and wide desktop widths without horizontal scrolling.
- The design guidelines target WCAG 2.2 AA contrast and require loading, error, empty, disabled, focus, and success states to be considered for interactive components.

## Root-Level Developer Workflow

The frontend and backend live in the same repository but are separate applications with separate dependency managers and test commands. Backend-specific setup and configuration guidance is maintained in the [Backend Developer Guide](../server/README.md); use the following workflow to run both applications together.

1. **Start backend services** (from the repository root):
   - With Docker Compose:
     ```bash
     cp server/.env.example server/.env
     # edit server/.env and replace CHANGE_ME values
     docker compose --env-file server/.env up --build -d
     ```
     Run host-side Alembic migrations if needed against the local PostgreSQL database (`server/venv/bin/alembic -c server/alembic.ini upgrade head`). Compose does not apply migrations automatically. See [Docker Development Environment](../docs/development/docker-development.md).
   - Or run the FastAPI app directly from `server/` with its virtual environment and host-side `DATABASE_URL`.
2. **Start the frontend** (from `client/`):
   ```bash
   npm ci
   npm run dev
   ```
   The Vite proxy defaults to `http://127.0.0.1:8000`.
3. **Configure the frontend API base URL** if needed: the default `VITE_API_BASE_URL=/api` works with the Vite/Nginx proxy. Do not use `http://api:8000` in browser-visible configuration.
4. **Understand API proxying:** browser requests to `/api/...` are stripped of `/api` and forwarded to the FastAPI service. The API currently exposes `/`, `/health`, and `/ready`; the frontend's live dashboard card uses `/health` and `/ready`.
5. **Access the apps and docs:**
   - Frontend local: `http://localhost:5173`
   - Frontend Docker dev: `http://127.0.0.1:${FRONTEND_DEV_PORT:-5173}`
   - Frontend Docker production: `http://127.0.0.1:${FRONTEND_PORT:-8080}`
   - Backend API: `http://127.0.0.1:${API_PORT:-8000}`
   - FastAPI Swagger UI: `http://127.0.0.1:${API_PORT:-8000}/docs`
   - FastAPI ReDoc: `http://127.0.0.1:${API_PORT:-8000}/redoc`
6. **Run tests in the relevant application:**
   - Frontend (from `client/`): `npm run lint`, `npm test`, `npm run build`
   - Backend (from `server/`): `python -m unittest discover -s tests -t . -v`

Commands must be run in the repository/directory indicated: npm scripts live in `client/package.json`; Python tests and Alembic live in `server/`.

## Troubleshooting

### Port conflicts

- For local Vite, choose another port with `npm run dev -- --port 5174` or stop the process using port `5173`.
- For Docker, change `FRONTEND_DEV_PORT`, `FRONTEND_PORT`, `API_PORT`, `POSTGRES_PORT`, or `PGADMIN_PORT` in `server/.env`, then restart the relevant Compose services.
- If you change `POSTGRES_PORT`, also update the host-side `DATABASE_URL` in `server/.env` to use the same port.
- `frontend-dev` runs Vite with `--strictPort`, so it exits instead of silently choosing a different container port; change the host mapping/env variable and recreate the service.

### Missing environment variables

- Compose interpolation errors such as `POSTGRES_DB must be set in server/.env` mean `server/.env` is missing or incomplete. Create it from `server/.env.example` and replace `CHANGE_ME` values.
- Always pass `--env-file server/.env` from the repository root, or export the required variables in your shell.
- Frontend `.env` is optional for local development. If `VITE_API_BASE_URL` is invalid, the API client throws an `ApiError` with `kind: "config"`.

### Dependency installation issues

- Confirm Node.js satisfies `^20.19.0 || >=22.12.0`; Node 22 is recommended (`client/.nvmrc`).
- Use `npm ci` for a clean lockfile-based install. If installation still fails, remove `client/node_modules` and run `npm ci` again.
- In Docker development, host dependencies do not replace container dependencies because of the anonymous `/app/node_modules` volume. After changing `package.json` or `package-lock.json`, rebuild and renew that volume:
  ```bash
  docker compose --env-file server/.env --profile frontend-dev up --build --force-recreate --renew-anon-volumes frontend-dev
  ```

### Docker build failures

- Run the build from the repository root with the `./client` context, or directly:
  ```bash
  docker build --target production --build-arg VITE_API_BASE_URL=/api -t m-entry-frontend ./client
  ```
- Confirm `client/package.json` and `client/package-lock.json` are in sync; the Docker build runs `npm ci`.
- `client/.dockerignore` excludes `.env` files, `node_modules`, `dist`, `.git`, docs, and cache files. The production image expects `VITE_API_BASE_URL` as a build argument rather than from `client/.env`.
- If you only changed frontend source in development, HMR should pick it up through the bind mount; changes to dependencies or Docker/Nginx configuration require a rebuild.

### API proxy failures

- Local: verify the API is reachable at `http://127.0.0.1:8000/health`. Override the target with `DEV_API_PROXY_TARGET` if the API uses a different host/port.
- Docker: `DEV_API_PROXY_TARGET` is set to `http://api:8000`; confirm the `api` service is running and healthy. The frontend waits for the API health check before starting.
- The proxy strips `/api`: `/api/health` maps to the backend `/health`. Do not set `VITE_API_BASE_URL` to `http://api:8000` (Docker-internal) because browser code cannot resolve it.
- If you use an absolute cross-origin API URL, configure the backend `CORS_ORIGINS` setting with that exact frontend origin; the FastAPI backend wires `CORSMiddleware` for explicitly configured origins.

### Database or API availability issues

- Check Compose status and logs:
  ```bash
  docker compose --env-file server/.env ps
  docker compose --env-file server/.env logs -f api
  docker compose --env-file server/.env logs -f postgres
  ```
- Check liveness and readiness:
  ```bash
  curl http://127.0.0.1:8000/health
  curl -i http://127.0.0.1:8000/ready
  ```
- `/health` returning `200` only means the API process is responding. A `503` from `/ready` means the API cannot reach PostgreSQL; check the database password character rules, host/container address settings, and PostgreSQL logs.
- Docker Compose does not automatically apply Alembic migrations. If database tables or seed roles are missing, run the host-side migration workflow documented in [Backend Environment Configuration](../docs/development/environment-configuration.md#database-migrations-with-alembic).
- The dashboard backend status card reports API health and readiness failures independently; mock feature workflows continue to run because they do not require live backend endpoints.

## Additional Documentation

- [Project README](../README.md)
- [Backend Developer Guide](../server/README.md)
- [Frontend Docker Environment](docs/development/frontend-docker-environment.md)
- [Frontend Environment Configuration](docs/development/frontend-environment-configuration.md)
- [Frontend Testing](docs/development/frontend-testing.md)
- [M-Entry UI/UX Design and Frontend Implementation Guidelines](M-ENTRY-UI-UX-DESIGN-GUIDELINES.md)
- [Docker Development Environment](../docs/development/docker-development.md)
- [Backend Environment Configuration](../docs/development/environment-configuration.md)
- [FastAPI Integration Status](../docs/development/fastapi-integration-status.md)
- [User and Organization Database Schema](../docs/architecture/user-organization-database-schema.md)
