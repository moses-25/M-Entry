# Manual Render Backend Deployment

This guide walks through deploying the M-Entry backend manually in the Render
Dashboard as a Docker Web Service. It reuses the existing Render PostgreSQL
database and connects to the already-deployed frontend Render Static Site. For
the frontend Static Site setup, see
[Manual Render Frontend Deployment](render-frontend-manual.md).

The existing production resources in the PRIMETEK / M-Entry / Production project
are:

- **Backend Web Service:** `m-entry-backend` (`server/`, Docker runtime, Oregon)
- **Frontend Static Site:** `m-entry-frontend` (`client/`, Oregon)
- **Render PostgreSQL:** `mentry-db` (database `m_entry_db`, user `developer`, Oregon)

Reuse these services and the existing database. Do not create another database,
backend service, or frontend service for this deployment.

No Render CLI or Blueprint sync is required. Render builds the backend from the
Git branch you select, so the deployment branch must contain the backend changes
described here before you create or deploy the service:

- Render `postgresql://` connection strings are accepted by the backend and
  normalized to `postgresql+asyncpg://` for SQLAlchemy/asyncpg.
- `sslmode` query parameters are normalized to asyncpg's `ssl` parameter.
- The FastAPI app wires configurable CORS middleware so the Static Site can call
  the backend from another origin.
- `/ready` returns `503` for connection failures such as a refused database
  connection instead of returning `500`.

> **Scope reminder:** the only live backend endpoints are `GET /`, `GET /health`,
> and `GET /ready`. Authentication, events, tickets, orders, payments, check-in,
> Redis, Celery, email, and SMS are not implemented. Do not provision or configure
> those services for this deployment.

## 1. Gather the existing values

You need three values. Keep the database URL and secret key out of Git, chat, and
logs.

1. **Backend deployment branch or commit**
   - Commit and push the backend deployment changes first.
   - In Render, deploy that branch, or merge it to `main` and deploy `main`.
   - Uncommitted changes in your local working tree are not deployed by Render.

2. **Existing Render PostgreSQL connection URL**
   - Open the existing PostgreSQL service in the Render Dashboard.
   - Open **Connect** / **Info** and copy the **Internal Database URL**.
   - It has the form `postgresql://USER:PASSWORD@INTERNAL_HOST/DATABASE`, or may
     include an explicit `:PORT`; when the port is omitted, asyncpg uses `5432`.
     Paste it as-is; the backend handles the `postgresql://` scheme.
   - The backend Web Service must be in the **same Render region** as the database
     to use the internal URL. Do not create a second database.
   - If the backend cannot be placed in the database's region, configure external
     access on the database and use its **External Database URL** with
     `?sslmode=require` appended. The backend converts that to asyncpg's
     `ssl=require`. Prefer the internal URL whenever possible.

3. **Frontend Static Site origin**
   - From the frontend Render Static Site, copy its public URL, for example
     `https://m-entry-frontend.onrender.com`.
   - Use the exact origin only: scheme + host, no trailing slash and no path.
   - If users access the frontend through a custom domain, include that origin too
     as a comma-separated value in `CORS_ORIGINS`.

## 2. Create the backend Web Service

In the Render Dashboard:

1. Select **New > Web Service** and connect the GitHub repository
   `moses-25/M-Entry` if it is not already connected. If `m-entry-backend`
   already exists, open and update that service instead of creating a duplicate.
2. Configure the service:

| Render setting | Value |
| --- | --- |
| Name | `m-entry-backend` (or any available name) |
| Region | The **same region** as the existing Render PostgreSQL database |
| Branch | The pushed branch containing the backend deployment changes (preferably `main` after merge) |
| Root Directory | `server` |
| Runtime / Language | `Docker` |
| Dockerfile Path | `./Dockerfile` |
| Docker Build Context | `.` if Render shows a separate field; otherwise leave the default (the root directory) |
| Docker Command | Leave blank so the Dockerfile production `CMD` runs |
| Health Check Path | `/health` |

The production image binds Uvicorn to `0.0.0.0:$PORT`. Render injects `PORT`
(default `10000`), so do not hard-code a different port.

## 3. Add backend environment variables

Add these variables in the service's **Environment** section. Mark `SECRET_KEY`
and `DATABASE_URL` as secret values if the dashboard offers the option.

| Variable | Value |
| --- | --- |
| `ENVIRONMENT` | `production` |
| `DEBUG` | `false` |
| `SECRET_KEY` | A generated value of at least 32 bytes, not a placeholder |
| `DATABASE_SOURCE` | `local` |
| `DATABASE_URL` | The existing Render PostgreSQL URL from step 1 |
| `CORS_ORIGINS` | The exact frontend origin, e.g. `https://m-entry-frontend.onrender.com` (comma-separated if multiple) |
| `APP_NAME` | Optional; defaults to `M-Entry API` |
| `APP_VERSION` | Optional; defaults to `0.1.0` |
| `DB_POOL_SIZE` | Optional; defaults to `5` |
| `DB_MAX_OVERFLOW` | Optional; defaults to `10` |
| `DB_POOL_TIMEOUT` | Optional; defaults to `30` seconds |
| `DB_POOL_RECYCLE` | Optional; defaults to `1800` seconds |
| `CORS_ALLOW_METHODS` | Optional; defaults to `GET,POST,PUT,PATCH,DELETE,OPTIONS` |
| `CORS_ALLOW_HEADERS` | Optional; defaults to `Authorization,Content-Type,Accept` |

Generate the secret locally:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

Notes:

- `DATABASE_SOURCE=local` means the backend uses `DATABASE_URL`. This is still
  the correct value for a hosted Render PostgreSQL database; `supabase` is only
  for selecting `SUPABASE_DATABASE_URL`.
- Paste the Render PostgreSQL URL exactly as copied. Do not change it to a
  different scheme or hand-encode the password unless Render's URL already
  encodes it.
- Append `?sslmode=require` only for an external Render database URL (or if you
  intentionally want to require TLS on the internal URL). Both `sslmode=require`
  and `ssl=require` are accepted.
- Do not set `PORT`; Render provides it.
- Do not set `SUPABASE_DATABASE_URL`, Redis, Celery, Resend, Twilio, JWT, or other
  reserved template variables. They are not used by the backend.
- Do not upload or commit `server/.env`.
- Production validation rejects `DEBUG=true`, short or placeholder `SECRET_KEY`
  values, placeholder database passwords, and invalid CORS origins.

## 4. Configure migrations

The backend does not run database migrations automatically when Uvicorn starts.
Inspect the current production schema and Alembic revision before applying any
migration, confirm a recoverable backup exists, and apply only additive migrations
to a database whose state matches the migration chain. Render's free PostgreSQL
plan does not provide point-in-time recovery, and free Web Services do not include
Pre-Deploy Commands. Never rewrite or drop production tables to force a migration.

- **Paid Render service with Pre-Deploy Command available:** add this command in
  the service's **Settings**:
  ```bash
  alembic upgrade head
  ```
  It runs before each deploy with the service environment and image, so the
  migration uses the configured production database.
- **If Pre-Deploy Command is not available on your plan:** run the migration once
  from your local checkout against the existing database, using the Render
  **External Database URL** with `?sslmode=require` appended:
  ```bash
  cd server
  read -rsp "Render external DATABASE_URL: " DATABASE_URL; echo
  export DATABASE_URL
  export DATABASE_SOURCE=local
  export ENVIRONMENT=production
  export DEBUG=false
  export SECRET_KEY="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"
  venv/bin/python -m alembic current
  venv/bin/python -m alembic upgrade head
  unset DATABASE_URL SECRET_KEY
  ```
  The temporary `SECRET_KEY` is only needed to load validated settings for
  Alembic and is not stored. Only run this against the intended Render database;
  inspect `alembic current` and the public schema first if the database already
  has tables that were not created by these migrations. If Render Shell is
  available, you can run `alembic upgrade head` there instead. The migration chain
  is additive when the database is empty: `f9b0b7e24790` (empty baseline) →
  `82fa28a30bcf` (creates `organizations`, `roles`, `users`,
  `organization_members`, `user_roles`) → `9a8e0b7390e1` (seeds the four canonical
  system roles). The seed migration refuses to run if canonical roles already
  exist, so stop and reconcile the schema history rather than editing production
  tables manually.

## 5. Deploy and verify the backend

Click **Deploy web service** (or **Manual Deploy > Deploy latest commit**). Wait
for the build and deploy to finish, then open the service logs. Startup fails fast
with a sanitized configuration error if a required setting is missing or invalid.

Verify liveness and database readiness:

```bash
BACKEND_URL="https://<backend-service>.onrender.com"

curl -i "$BACKEND_URL/health"
curl -i "$BACKEND_URL/ready"
```

Expected results:

- `GET /health` returns `200` with
  `{"status":"healthy"}`. This does not query the database.
- `GET /ready` returns `200` with
  `{"status":"ready","database":"ok"}` after a successful `SELECT 1`.
- If the database is unreachable, `/ready` returns
  `503 {"status":"not_ready","database":"unavailable"}` and does not expose
  connection details or secrets.

Verify CORS for the frontend origin:

```bash
FRONTEND_ORIGIN="https://<frontend-service>.onrender.com"

curl -i -X OPTIONS "$BACKEND_URL/health" \
  -H "Origin: $FRONTEND_ORIGIN" \
  -H "Access-Control-Request-Method: GET"
```

Expected: success response with
`access-control-allow-origin: https://<frontend-service>.onrender.com`. A
different unconfigured origin is rejected by preflight (HTTP `400` and no
`access-control-allow-origin` header).

## 6. Point the frontend Static Site at the backend

For a complete frontend Static Site setup or update, see
[Manual Render Frontend Deployment](render-frontend-manual.md).

In the Render Dashboard for the existing frontend Static Site:

1. Open **Environment** and set:
   ```text
   VITE_API_BASE_URL=https://<backend-service>.onrender.com
   ```
   Use the backend origin only: no trailing slash and no `/api`. The backend
   routes live at the root (`/health`, `/ready`), not under `/api`.
2. Trigger a new frontend deploy/redeploy. `VITE_API_BASE_URL` is a Vite
   **build-time** variable; changing it without rebuilding and redeploying the
   Static Site does not update the browser bundle.
3. Open the deployed frontend, confirm the dashboard backend status card shows
   the live health/readiness results, and check the browser developer console for
   CORS or mixed-content errors.

Keep `CORS_ORIGINS` on the backend in sync with the exact origin users open in
the browser. If you add a frontend custom domain later, add it to `CORS_ORIGINS`
and redeploy the backend.

## Troubleshooting

| Symptom | Checks |
| --- | --- |
| Backend deploy fails at startup with a configuration error | Check `ENVIRONMENT=production`, `DEBUG=false`, strong non-placeholder `SECRET_KEY`, valid `CORS_ORIGINS`, and `DATABASE_SOURCE=local` with `DATABASE_URL` set. Logs intentionally omit secret values. |
| `/health` works but `/ready` returns `503` | Confirm `DATABASE_URL` is the existing Render PostgreSQL URL, the backend service and database are in the same region when using the internal URL, and the database is available. For an external URL, append `?sslmode=require`. |
| Build or start fails with database connection keyword errors | Ensure you are deploying the branch with the URL normalization changes in `server/app/core/config.py`; use `?sslmode=require` or `?ssl=require`, not unsupported custom query parameters. |
| Browser requests fail with a CORS error | Set `CORS_ORIGINS` to the exact frontend origin (scheme + host, no trailing slash/path or `*` unless intentional), redeploy the backend, and confirm `VITE_API_BASE_URL` matches the backend public origin. |
| Frontend still calls localhost or `/api` | Update `VITE_API_BASE_URL` in the Static Site environment and trigger a full rebuild/redeploy. Verify the built bundle is served from the new deploy. |
| `alembic upgrade head` fails on an existing database | Verify the intended Render database and inspect `alembic current`/existing tables before changing anything. Do not delete production data to force a migration. |
| Free Render Web Service appears asleep | Free web services spin down when idle; the first request can be slow. This is a Render plan behavior, not a backend readiness failure. |

## Security and rollback notes

- Never commit `server/.env`, paste production database URLs into source files,
  or log configuration values. Use Render environment variables only.
- Prefer the Render PostgreSQL internal URL. If you use an external URL, keep
  access controls narrow and keep TLS required.
- Use `CORS_ORIGINS` with explicit frontend origins; the middleware does not allow
  credentials.
- Render retains deploy history. Roll back a bad backend deploy from the
  **Deploys** page, and only revert database migrations separately after reviewing
  data impact.
