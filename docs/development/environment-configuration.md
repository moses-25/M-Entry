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

## Where configuration is defined

All backend configuration is centralized in `server/app/core/config.py`. That module
defines the Pydantic `Settings` class and the cached `get_settings()` accessor.

Do not load `.env` or read environment variables in other modules. Application code
should import and use `get_settings()` instead.

### Settings fields

| Environment variable | Field          | Required | Default        |
| -------------------- | -------------- | -------- | -------------- |
| `DATABASE_URL`       | `database_url` | Yes      | —              |
| `SECRET_KEY`         | `secret_key`   | Yes      | —              |
| `APP_NAME`           | `app_name`     | No       | `M-Entry API`  |
| `APP_VERSION`        | `app_version`  | No       | `0.1.0`        |
| `DEBUG`              | `debug`        | No       | `false`        |
| `ENVIRONMENT`        | `environment`  | No       | `development`  |

`DATABASE_URL` and `SECRET_KEY` have no defaults, so startup fails with a validation
error if they are missing. `SECRET_KEY` and `DATABASE_URL` are stored as `SecretStr`.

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

Do not log settings or return secrets in API responses. `repr(settings)` and
`model_dump_json()` mask both fields, but avoid dumping configuration unnecessarily.
Never place real credentials in documentation, tests, logs, or error messages.

## Production configuration and security

- Provide configuration through the deployment platform's environment variables.
  `server/.env` is for local development only.
- Set `DEBUG=false` and `ENVIRONMENT=production` in production. Enabling `DEBUG` exposes
  tracebacks in responses.
- Use a strong, generated `SECRET_KEY` and a production `DATABASE_URL`.
- Never commit `server/.env` or real credentials.

## Verification

From `server/`:

```bash
python -m unittest discover -s tests -t . -v
python -m py_compile app/core/config.py app/main.py
```
