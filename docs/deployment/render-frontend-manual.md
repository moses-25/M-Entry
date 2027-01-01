# Manual Render Frontend Deployment

This guide walks through deploying the M-Entry frontend manually in the Render
Dashboard as a **Static Site**. It covers both a first deployment and updating an
existing Static Site to call the deployed Render backend.

The frontend is a Vite React single-page application in `client/`. Render builds
the production bundle and serves it as static files; it does not run Nginx or the
Docker image in this deployment path. The browser calls the backend directly from
the built `VITE_API_BASE_URL`, so the backend must allow the frontend origin with
CORS.

For the backend service itself, including the existing Render PostgreSQL setup
and `CORS_ORIGINS`, see
[Manual Render Backend Deployment](render-backend-manual.md).

> **Scope reminder:** the only live API calls are the dashboard health and
> readiness checks (`GET /health` and `GET /ready`). Authentication, events,
> tickets, orders, payments, check-in, Redis, Celery, email, and SMS are not
> implemented in the backend. Frontend feature workflows remain clearly labelled
> in-memory mocks; do not present them as live backend operations.

## 1. Prerequisites

Gather these values before configuring the Static Site:

1. **Frontend deployment branch**
   - Commit and push the frontend source you want Render to build.
   - Uncommitted changes in a local worktree are not deployed by Render.
   - If you use the Render Blueprint, the repository root must contain the
     committed `render.yaml` from the frontend deployment branch. Manual
     Dashboard settings work without the Blueprint file.

2. **Public backend origin**
   - From the Render backend Web Service, copy its public URL, for example
     `https://<backend-service>.onrender.com`.
   - Use the origin only: `https://` or `http://` plus host, with **no trailing
     slash** and **no `/api` path**.
   - The FastAPI endpoints are at the backend root: `/health` and `/ready`. They
     are not mounted under `/api`.
   - The backend must already be deployed and have its own environment configured;
     see [Manual Render Backend Deployment](render-backend-manual.md).

3. **The frontend origin users will open**
   - For an existing Render Static Site, copy its public URL, for example
     `https://m-entry-frontend.onrender.com`.
   - If you use a custom domain, use the exact custom-domain origin as well.
   - This same origin must be listed in the backend's `CORS_ORIGINS` setting.

## 2. Deploy from the Render Blueprint (recommended for a new site)

The repository-root `render.yaml` defines the frontend Static Site:

- Service type: **Static Site** (`runtime: static`)
- Root directory: `client`
- Build command: `npm ci && npm run build`
- Publish directory: `./dist`
- Node version: `22.22.0` via `NODE_VERSION` (matches `client/.nvmrc` and CI)
- Environment variable: `VITE_API_BASE_URL` with `sync: false`, so Render prompts
  for the backend URL during setup
- Rewrite rule: `/*` → `/index.html` so React Router deep links work

In the Render Dashboard:

1. Select **New > Blueprint** and connect the repository
   `moses-25/M-Entry` if it is not already connected.
2. Choose the pushed branch containing the frontend `render.yaml`.
3. When prompted for `VITE_API_BASE_URL`, enter the public backend origin from
   step 1, for example `https://<backend-service>.onrender.com`.
4. Apply the Blueprint and wait for the static build to finish.

If a frontend Static Site already exists, do not create a second site with the
same name. Use the manual settings in the next section to inspect or update the
existing service instead.

## 3. Configure or update an existing Static Site manually

In the Render Dashboard, open the existing frontend Static Site (or create one
with **New > Static Site** and connect `moses-25/M-Entry`), then use these
settings:

| Render setting | Value |
| --- | --- |
| Name | `m-entry-frontend` (or the existing service name) |
| Branch | The pushed branch containing the frontend source to deploy |
| Root Directory | `client` |
| Runtime | Static Site |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` (Render stores this as `./dist`) |

Add or update these environment variables in the service's **Environment**
section:

| Variable | Value | Notes |
| --- | --- | --- |
| `NODE_VERSION` | `22.22.0` | Matches `client/.nvmrc` and frontend CI. |
| `VITE_API_BASE_URL` | `https://<backend-service>.onrender.com` | Public backend origin only. No trailing slash and no `/api`. |

Configure the SPA fallback under **Redirects/Rewrites**:

| Source | Destination | Action |
| --- | --- | --- |
| `/*` | `/index.html` | Rewrite |

Use **Rewrite**, not a permanent redirect, so client-side routes such as `/events`
or `/login` load the React app while still serving existing static assets such as
`/assets/*` directly.

Important configuration rules:

- `VITE_API_BASE_URL` is a **build-time** variable. Vite embeds it in the browser
  bundle when `npm run build` runs. Changing the value in Render does not change
  an already-published site until you trigger a new deploy/build.
- Do not leave `VITE_API_BASE_URL` at the local default `/api` for a Render
  Static Site. The Static Site has no `/api` reverse proxy; the catch-all rewrite
  would return `index.html` for API paths instead of reaching FastAPI.
- Do not use Docker-internal addresses such as `http://api:8000` in browser
  configuration.
- Use `https://` for the backend URL when the frontend is served over HTTPS to
  avoid mixed-content blocking.
- All `VITE_*` values are public and embedded in the browser bundle. Never put
  secrets, tokens, database URLs, or private keys in frontend environment
  variables. Do not commit `client/.env`.

## 4. Allow the frontend origin on the backend

Because the Static Site calls the backend on a different origin, configure the
backend Web Service:

1. In the backend Render Web Service's **Environment**, set:
   ```text
   CORS_ORIGINS=https://m-entry-frontend.onrender.com
   ```
   Use the exact frontend origin users open in the browser. If there are multiple
   origins (for example a Render URL and a custom domain), separate them with
   commas:
   ```text
   CORS_ORIGINS=https://m-entry-frontend.onrender.com,https://tickets.example.com
   ```
   Do not include trailing slashes, paths, credentials, or `*` in production.
2. Save the backend environment changes and trigger a backend redeploy if Render
   does not do so automatically.
3. Confirm the backend is running the branch that includes the CORS middleware
   changes. See [Manual Render Backend Deployment](render-backend-manual.md).

If you later add a frontend custom domain, add that exact origin to the backend
`CORS_ORIGINS` and redeploy the backend.

## 5. Deploy and verify

### Optional local verification before deploying

From the repository root:

```bash
cd client
npm ci
npm run lint
npm test
VITE_API_BASE_URL="https://<backend-service>.onrender.com" npm run build
grep -R "https://<backend-service>.onrender.com" dist/assets
```

The build should succeed and the generated bundle should contain the backend
origin. `client/.env` is not needed and must not contain production secrets.

### Trigger the Render deploy

In the Static Site's Render Dashboard:

1. Save the environment variables and rewrite rule.
2. Trigger **Manual Deploy > Deploy latest commit** (or redeploy after saving a
   changed `VITE_API_BASE_URL`).
3. Wait for the build logs to complete successfully. The build runs
   `npm ci && npm run build` from `client/` and publishes `dist/`.

### Check the site

Replace the placeholder URLs with the real frontend and backend origins:

```bash
FRONTEND_URL="https://<frontend-service>.onrender.com"
BACKEND_URL="https://<backend-service>.onrender.com"

curl -I "$FRONTEND_URL/"
curl -I "$FRONTEND_URL/events"
curl -fsS "$FRONTEND_URL/events" | grep -q '<div id="root"></div>'
curl -i "$BACKEND_URL/health"
curl -i -X OPTIONS "$BACKEND_URL/health" \
  -H "Origin: $FRONTEND_URL" \
  -H "Access-Control-Request-Method: GET"
```

Expected results:

- `/` and a deep link such as `/events` return the SPA shell instead of a Render
  `404`.
- The preflight response includes
  `access-control-allow-origin: https://<frontend-service>.onrender.com`.
- Opening the site in a browser shows the dashboard backend status card using the
  deployed backend's health and readiness results.
- Browser DevTools shows requests going to `https://<backend-service>.onrender.com/health`
  and `/ready` (not `/api/health`, `/api/ready`, or `localhost`), with no CORS or
  mixed-content errors.

## Troubleshooting

| Symptom | Checks |
| --- | --- |
| The frontend requests `/api/health` or `/api/ready` | `VITE_API_BASE_URL` was unset or still `/api` when the bundle was built. Set it to the backend origin and trigger a full redeploy. |
| API requests return the HTML page instead of JSON | The site is calling its own origin because `VITE_API_BASE_URL` is relative or missing. Set the absolute backend origin and rebuild; the catch-all rewrite is not an API proxy. |
| Browser reports a CORS error | Add the exact frontend origin (scheme + host, no trailing slash/path) to the backend `CORS_ORIGINS`, redeploy the backend, and confirm `VITE_API_BASE_URL` points to that same backend origin. |
| Refreshing a route such as `/events` returns 404 | Add the `/*` → `/index.html` **Rewrite** rule in the Static Site's Redirects/Rewrites settings. |
| Build fails or uses the wrong Node version | Confirm Root Directory is `client`, Build Command is `npm ci && npm run build`, `package-lock.json` is committed, and `NODE_VERSION` is `22.22.0`. |
| Site shows old backend URL after changing Render env vars | `VITE_API_BASE_URL` is embedded at build time. Trigger a new deploy and confirm the new build completed; do not only restart a static site. |
| Backend status card shows unavailable | Check backend `/health` and `/ready` directly; remember `/ready` returns `503` when the Render PostgreSQL connection is not working. Also confirm the backend service is awake and uses `https://`. |
| Custom domain fails API calls | Add the custom-domain origin to backend `CORS_ORIGINS` and redeploy the backend. Keep `VITE_API_BASE_URL` pointed at the backend origin. |

## Security and rollback notes

- Never commit `client/.env` or put secrets in `VITE_*` variables; everything in
  the Vite bundle is public.
- The frontend route guards and capability checks are UX controls only. They are
  not backend authorization, and the backend currently has no authentication or
  business APIs.
- Keep the backend `CORS_ORIGINS` list explicit and limited to origins you
  control; credentials are not enabled by the backend CORS configuration.
- Render retains static-site deploy history. Roll back a bad frontend deploy from
  the **Deploys** page, and remember to roll back or rebuild if the change includes
  a `VITE_API_BASE_URL` update.
