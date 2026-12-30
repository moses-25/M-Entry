# Frontend Environment Configuration

API configuration access through `import.meta.env` is centralized in
`client/src/api/config.js`. Do not read API configuration variables directly in
components or feature code. The frontend repository also contains a pre-existing
development-only `import.meta.env.DEV` check in
`client/src/components/FormField/FormField.jsx`; that check is outside this
configuration boundary and issue scope.

## Local setup

From the repository root:

```bash
cp client/.env.example client/.env
```

`client/.env` is ignored by Git. The example value matches the default, so copying it
is optional for local development.

## Variables

| Environment variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `/api` | Base URL for all API requests |
| `DEV_API_PROXY_TARGET` | No | `http://127.0.0.1:8000` | Node-side Vite development proxy target |
| `DEV_HMR_CLIENT_PORT` | No | Unset | Node-side HMR client port when using a published host port |

`VITE_API_BASE_URL` accepts a same-origin path starting with a single `/` (for example
`/api`) or an absolute `http://` or `https://` URL with an optional path prefix.
Query strings and fragments are rejected. An invalid value fails at the configuration
boundary with an `ApiError` whose `kind` is `config`.

All `VITE_*` values are embedded in the client bundle and are therefore public. Never
put secrets, private keys, or server credentials in frontend environment variables.
`DEV_API_PROXY_TARGET` and `DEV_HMR_CLIENT_PORT` are read by `client/vite.config.js`
for the development server only and are not exposed to browser code.

In a Docker production build, `VITE_API_BASE_URL` is a build-time argument and the
default `/api` keeps browser requests same-origin through the Nginx proxy. Do not
set it to a Docker-internal service address such as `http://api:8000`.

For a Render Static Site, set `VITE_API_BASE_URL` in the Render service environment
to the public backend origin (for example,
`https://<backend-service>.onrender.com`) before the build runs. The Static Site has
no `/api` reverse proxy, and the FastAPI endpoints are at the backend root, so do
not add `/api` to this URL. The value is embedded in the build output; changing it
requires a redeploy. The repository-root `render.yaml` defines the static-site build,
the `/*` → `/index.html` SPA rewrite, and the build-time environment variable.
Because the Static Site and API use different origins, configure the backend
`CORS_ORIGINS` setting with the exact frontend origin.

## Development proxy

When running `npm run dev`, Vite proxies requests under `/api` to
`http://127.0.0.1:8000` by default. The target can be changed with the Node-side
`DEV_API_PROXY_TARGET` variable; Docker Compose sets it to `http://api:8000` so
the container can reach the API service. The current FastAPI application exposes
routes at the root (`/`, `/health`, `/ready`), so the proxy strips the `/api` prefix:

- `/api/health` -> `<DEV_API_PROXY_TARGET>/health`
- `/api/ready?check=database` -> `<DEV_API_PROXY_TARGET>/ready?check=database`

If the backend later mounts its API under `/api`, update the proxy rewrite and
`VITE_API_BASE_URL` together.

For Docker development and production serving instructions, see the
[Frontend Docker Environment](frontend-docker-environment.md) guide.

For a non-proxied API, set an absolute URL:

```bash
VITE_API_BASE_URL=https://api.example.com/api
```

## Using the API client

Import the centralized client from `client/src/api`:

```js
import { apiClient } from '../api/index.js'

const health = await apiClient.get('/health')
const ready = await apiClient.get('/ready', {
  query: { check: 'database', fields: ['status', 'database'] },
})
const event = await apiClient.post(
  '/events',
  { name: 'Launch Event' },
  { timeout: 10_000 },
)
```

Available methods are `get`, `post`, `put`, `patch`, `delete`, and `request`. Plain
objects and arrays are sent as JSON. The API client does not force a JSON
`Content-Type` header for `FormData`, `URLSearchParams`, blobs, or binary bodies.
Native Fetch/browser behavior may still supply appropriate `Content-Type` headers
automatically for some body types, such as `URLSearchParams` and typed blobs. Bodyless
requests do not receive an automatic `Content-Type` from the client.

Requests accept a caller `signal` for cancellation and an optional positive `timeout`
in milliseconds. Failures are normalized as `ApiError` instances with `kind` set to
`http`, `network`, `timeout`, `aborted`, `parse`, or `config`. HTTP and parse errors
preserve `status`, `statusText`, parsed `data` (or raw text), `method`, and `url`;
underlying failures are available as `cause`.

The client intentionally does not store tokens, attach authentication headers, retry
requests, or implement offline scanner behavior. Those concerns belong to future
dedicated modules.
