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

Generate a strong `SECRET_KEY` with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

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

## Configuration validation

Settings are instantiated when `server/app/main.py` is imported, so invalid configuration
prevents the FastAPI application from starting. Validation errors are raised as
`ConfigurationError` and identify the offending setting without including its value.

Validation rules:

- `DATABASE_URL` must be present and non-empty.
- `DATABASE_URL` must use the exact, lowercase `postgresql+asyncpg://` scheme.
- `DATABASE_URL` must not have leading or trailing whitespace or line breaks.
- `DATABASE_URL` must include a host.
- `DATABASE_URL` must include exactly one database path segment.
- `DATABASE_URL` must not include a fragment. Query parameters, such as
  `?sslmode=require`, are allowed.
- `DATABASE_URL` must not include an explicitly empty port. If a port is present, it
  must be between 1 and 65535.
- IPv6 hosts must be enclosed in brackets, for example
  `postgresql+asyncpg://user:password@[::1]:5432/database`.
- `SECRET_KEY` must be present and non-empty.
- `SECRET_KEY` must not have leading or trailing whitespace, and that whitespace does
  not count toward the minimum length.
- `SECRET_KEY` must be at least 32 UTF-8 bytes long after whitespace validation.
- `APP_NAME` and `APP_VERSION` must not be empty or whitespace-only.
- `ENVIRONMENT` must be one of `development`, `testing`, `staging`, or `production`.
- `DEBUG` must be `false` when `ENVIRONMENT` is `staging` or `production`. It may be
  `true` in `development` and `testing`.
- In `production`, placeholder values are rejected for `SECRET_KEY` and for the
  password in `DATABASE_URL`. Recognized placeholder markers include `CHANGE_ME`,
  `CHANGE-ME`, `CHANGEME`, `REPLACE_ME`, `YOUR_SECRET_HERE`, and `PLACEHOLDER`.
  Database usernames and database names are not scanned for placeholders.

Sanitized `ConfigurationError` messages do not include submitted values. Default
traceback formatting also does not print local variables. However, Python traceback
objects still retain frame-local values, including raw configuration inputs. Error
reporting or logging systems that capture local variables can therefore expose those
values. If such a system is enabled, disable local-variable capture. For a future Sentry
integration, set `include_local_variables=False`. Do not log raw configuration values.

Common failures:

- `SECRET_KEY must be at least 32 bytes long` — generate a new key with the command
  above.
- `SECRET_KEY must not contain leading or trailing whitespace` — remove the padding.
- `APP_NAME must not be empty` / `APP_VERSION must not be empty` — provide non-blank
  values.
- `DATABASE_URL must use the postgresql+asyncpg:// scheme` — use the exact lowercase
  scheme.
- `DATABASE_URL must not contain leading or trailing whitespace` — remove padding or
  line breaks.
- `DATABASE_URL must not include an empty port` — remove the trailing colon or provide
  a port.
- `DATABASE_URL must include a single database name without additional path segments` —
  remove extra path segments.
- `DATABASE_URL must not include a fragment` — remove the `#...` fragment.
- `DEBUG must be disabled when ENVIRONMENT is staging or production` — set
  `DEBUG=false` or change `ENVIRONMENT`.
- `SECRET_KEY must not use a placeholder value in production` — replace the template
  placeholder with a real secret.
- `DATABASE_URL must not use placeholder credentials in production` — replace the
  placeholder database password.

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
Sanitized validation errors do not include secret values, and default traceback output
does not print local variables. Traceback objects still retain raw inputs in frame
locals, so error-reporting systems that capture local variables must disable that
behavior; for Sentry, set `include_local_variables=False`. Never place real credentials
in documentation, tests, logs, or error messages.

## Production configuration and security

- Provide configuration through the deployment platform's environment variables.
  `server/.env` is for local development only.
- Set `ENVIRONMENT=production` and `DEBUG=false`. Enabling `DEBUG` in `staging` or
  `production` is rejected at startup because it exposes tracebacks in responses.
- Use a strong, generated `SECRET_KEY` of at least 32 UTF-8 bytes with no leading or
  trailing whitespace.
- Replace all placeholder values. Production rejects `CHANGE_ME`, `CHANGE-ME`,
  `CHANGEME`, `REPLACE_ME`, `YOUR_SECRET_HERE`, and `PLACEHOLDER` markers in
  `SECRET_KEY` and in the password portion of `DATABASE_URL`. Usernames and database
  names are not scanned.
- Use a production `DATABASE_URL` with the exact lowercase `postgresql+asyncpg://`
  scheme, a single database name, no fragment, and no leading or trailing whitespace.
- Never commit `server/.env` or real credentials.

## Verification

From `server/`:

```bash
python -m unittest discover -s tests -t . -v
python -m py_compile app/core/config.py app/main.py tests/test_config.py tests/test_startup.py
```

The test suite covers configuration loading, precedence, defaults, validation rules,
secret sanitization, and application startup with valid and invalid configuration.
