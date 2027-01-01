import os
import unittest
from unittest.mock import AsyncMock, patch

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings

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

LOCAL_DATABASE_URL = (
    "postgresql+asyncpg://test_user:test_password@localhost:5432/test_db"
)
VALID_SECRET_KEY = "unit-test-secret-key-0123456789abcdef"

TEST_ENV = {
    "ENVIRONMENT": "testing",
    "DEBUG": "false",
    "DATABASE_SOURCE": "local",
    "DATABASE_URL": LOCAL_DATABASE_URL,
    "SUPABASE_DATABASE_URL": "",
    "SECRET_KEY": VALID_SECRET_KEY,
}

_session_module = None
_dependencies_module = None
_saved_environment = {}


def setUpModule():
    global _session_module, _dependencies_module, _saved_environment

    _saved_environment = {
        name: os.environ.get(name) for name in CONFIG_ENV_VARS
    }
    for name in CONFIG_ENV_VARS:
        os.environ.pop(name, None)
    os.environ.update(TEST_ENV)
    get_settings.cache_clear()

    import app.db.dependencies as dependencies_module
    import app.db.session as session_module

    _session_module = session_module
    _dependencies_module = dependencies_module


def tearDownModule():
    get_settings.cache_clear()
    for name, value in _saved_environment.items():
        if value is None:
            os.environ.pop(name, None)
        else:
            os.environ[name] = value


class DatabaseDependencyTests(unittest.IsolatedAsyncioTestCase):
    async def test_dependency_uses_existing_factory_and_yields_async_session(self):
        dependency = _dependencies_module.get_db()

        with patch.object(
            _dependencies_module,
            "async_session_factory",
            wraps=_session_module.async_session_factory,
        ) as factory:
            session = await anext(dependency)

            try:
                self.assertIsInstance(session, AsyncSession)
            finally:
                await dependency.aclose()

        factory.assert_called_once_with()

    async def test_session_is_closed_after_normal_completion(self):
        dependency = _dependencies_module.get_db()

        with patch.object(
            AsyncSession,
            "close",
            new_callable=AsyncMock,
        ) as close:
            await anext(dependency)

            with self.assertRaises(StopAsyncIteration):
                await anext(dependency)

        close.assert_awaited_once_with()

    async def test_session_is_closed_and_exception_propagates(self):
        dependency = _dependencies_module.get_db()

        with patch.object(
            AsyncSession,
            "close",
            new_callable=AsyncMock,
        ) as close:
            await anext(dependency)

            with self.assertRaisesRegex(RuntimeError, "endpoint failed"):
                await dependency.athrow(RuntimeError("endpoint failed"))

        close.assert_awaited_once_with()

    def test_dependency_works_with_fastapi_dependency_injection(self):
        app = FastAPI()

        @app.get("/session")
        async def session_endpoint(
            session: AsyncSession = Depends(_dependencies_module.get_db),
        ):
            return {"session_type": type(session).__name__}

        with patch(
            "asyncpg.connect",
            side_effect=AssertionError("dependency opened a database connection"),
        ):
            with TestClient(app) as client:
                response = client.get("/session")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"session_type": "AsyncSession"})


if __name__ == "__main__":
    unittest.main()
