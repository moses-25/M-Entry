import os
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings

CONFIG_ENV_VARS = (
    "APP_NAME",
    "APP_VERSION",
    "DEBUG",
    "ENVIRONMENT",
    "DATABASE_SOURCE",
    "DATABASE_URL",
    "SUPABASE_DATABASE_URL",
    "SECRET_KEY",
    "DB_POOL_SIZE",
    "DB_MAX_OVERFLOW",
    "DB_POOL_TIMEOUT",
    "DB_POOL_RECYCLE",
    "CORS_ORIGINS",
    "CORS_ALLOW_METHODS",
    "CORS_ALLOW_HEADERS",
)

FRONTEND_ORIGIN = "https://m-entry-frontend.onrender.com"
VALID_SECRET_KEY = "unit-test-secret-key-0123456789abcdef"

TEST_ENV = {
    "ENVIRONMENT": "testing",
    "DEBUG": "false",
    "DATABASE_SOURCE": "local",
    "DATABASE_URL": (
        "postgresql+asyncpg://test_user:test_password@localhost:5432/test_db"
    ),
    "SUPABASE_DATABASE_URL": "",
    "SECRET_KEY": VALID_SECRET_KEY,
}

_main_module = None
_saved_environment = {}


def setUpModule():
    global _main_module, _saved_environment

    _saved_environment = {
        name: os.environ.get(name) for name in CONFIG_ENV_VARS
    }
    for name in CONFIG_ENV_VARS:
        os.environ.pop(name, None)
    os.environ.update(TEST_ENV)
    get_settings.cache_clear()

    import app.main as main_module

    _main_module = main_module


def tearDownModule():
    get_settings.cache_clear()
    for name, value in _saved_environment.items():
        if value is None:
            os.environ.pop(name, None)
        else:
            os.environ[name] = value


def build_settings(**overrides):
    values = {
        "database_url": (
            "postgresql+asyncpg://test_user:test_password@localhost:5432/test_db"
        ),
        "secret_key": VALID_SECRET_KEY,
        "cors_origins": [FRONTEND_ORIGIN],
    }
    values.update(overrides)
    saved = {name: os.environ.get(name) for name in CONFIG_ENV_VARS}
    try:
        for name in CONFIG_ENV_VARS:
            os.environ.pop(name, None)
        return Settings(_env_file=None, **values)
    finally:
        for name, value in saved.items():
            if value is None:
                os.environ.pop(name, None)
            else:
                os.environ[name] = value


class CorsMiddlewareTests(unittest.TestCase):
    def setUp(self):
        dispose_patch = patch.object(
            _main_module, "dispose_engine", new=AsyncMock()
        )
        dispose_patch.start()
        self.addCleanup(dispose_patch.stop)

    def test_preflight_allows_configured_frontend_origin(self):
        app = _main_module.create_app(build_settings())
        headers = {
            "Origin": FRONTEND_ORIGIN,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "Authorization, Content-Type",
        }

        with TestClient(app) as client:
            response = client.options("/health", headers=headers)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.headers.get("access-control-allow-origin"),
            FRONTEND_ORIGIN,
        )
        self.assertIn("GET", response.headers.get("access-control-allow-methods", ""))
        self.assertIn(
            "authorization",
            response.headers.get("access-control-allow-headers", "").lower(),
        )
        self.assertNotIn("access-control-allow-credentials", response.headers)

    def test_simple_request_includes_cors_headers_for_configured_origin(self):
        app = _main_module.create_app(build_settings())

        with TestClient(app) as client:
            response = client.get(
                "/health", headers={"Origin": FRONTEND_ORIGIN}
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "healthy"})
        self.assertEqual(
            response.headers.get("access-control-allow-origin"),
            FRONTEND_ORIGIN,
        )

    def test_unconfigured_origin_is_not_allowed(self):
        app = _main_module.create_app(build_settings())
        headers = {
            "Origin": "https://attacker.example.com",
            "Access-Control-Request-Method": "GET",
        }

        with TestClient(app) as client:
            preflight = client.options("/health", headers=headers)
            simple = client.get(
                "/health", headers={"Origin": "https://attacker.example.com"}
            )

        self.assertEqual(preflight.status_code, 400)
        self.assertNotIn("access-control-allow-origin", preflight.headers)
        self.assertEqual(simple.status_code, 200)
        self.assertNotIn("access-control-allow-origin", simple.headers)

    def test_readiness_responses_include_cors_headers(self):
        app = _main_module.create_app(build_settings())
        check = AsyncMock(return_value=False)

        with patch.object(
            _main_module, "check_database_connectivity", check
        ):
            with TestClient(app) as client:
                response = client.get(
                    "/ready", headers={"Origin": FRONTEND_ORIGIN}
                )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(
            response.headers.get("access-control-allow-origin"),
            FRONTEND_ORIGIN,
        )
        self.assertEqual(
            response.json(),
            {"status": "not_ready", "database": "unavailable"},
        )


if __name__ == "__main__":
    unittest.main()
