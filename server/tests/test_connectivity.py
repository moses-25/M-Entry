import os
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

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

_connectivity_module = None
_main_module = None
_saved_environment = {}


def setUpModule():
    global _connectivity_module, _main_module, _saved_environment

    _saved_environment = {
        name: os.environ.get(name) for name in CONFIG_ENV_VARS
    }
    for name in CONFIG_ENV_VARS:
        os.environ.pop(name, None)
    os.environ.update(TEST_ENV)
    get_settings.cache_clear()

    import app.db.connectivity as connectivity_module
    import app.main as main_module

    _connectivity_module = connectivity_module
    _main_module = main_module


def tearDownModule():
    get_settings.cache_clear()
    for name, value in _saved_environment.items():
        if value is None:
            os.environ.pop(name, None)
        else:
            os.environ[name] = value


def make_engine(connection):
    engine = MagicMock()
    engine.connect.return_value = connection
    return engine


def make_connection(result=1, error=None):
    connection = MagicMock()
    connection.__aenter__ = AsyncMock(return_value=connection)
    connection.__aexit__ = AsyncMock(return_value=False)
    query_result = MagicMock()
    query_result.scalar_one.return_value = result
    connection.execute = AsyncMock(return_value=query_result, side_effect=error)
    return connection


class ConnectivityCheckTests(unittest.IsolatedAsyncioTestCase):
    async def test_select_one_success_returns_true(self):
        connection = make_connection(result=1)
        engine = make_engine(connection)

        with patch.object(_connectivity_module, "engine", engine):
            ready = await _connectivity_module.check_database_connectivity()

        self.assertTrue(ready)
        engine.connect.assert_called_once_with()
        connection.execute.assert_awaited_once()
        statement = connection.execute.await_args.args[0]
        self.assertEqual(str(statement), "SELECT 1")
        connection.__aexit__.assert_awaited_once()

    async def test_query_failure_returns_false_and_releases_connection(self):
        error = OperationalError(
            "SELECT 1",
            {},
            RuntimeError("database connection failed"),
        )
        connection = make_connection(error=error)
        engine = make_engine(connection)

        with patch.object(_connectivity_module, "engine", engine):
            ready = await _connectivity_module.check_database_connectivity()

        self.assertFalse(ready)
        connection.execute.assert_awaited_once()
        connection.__aexit__.assert_awaited_once()

    async def test_connection_failure_returns_false(self):
        error = OperationalError(
            "SELECT 1",
            {},
            RuntimeError("database connection failed"),
        )
        connection = make_connection()
        connection.__aenter__ = AsyncMock(side_effect=error)
        engine = make_engine(connection)

        with patch.object(_connectivity_module, "engine", engine):
            ready = await _connectivity_module.check_database_connectivity()

        self.assertFalse(ready)
        connection.execute.assert_not_awaited()
        connection.__aexit__.assert_not_awaited()

    async def test_connection_refused_returns_false(self):
        connection = make_connection()
        connection.__aenter__ = AsyncMock(
            side_effect=ConnectionRefusedError("connection refused")
        )
        engine = make_engine(connection)

        with patch.object(_connectivity_module, "engine", engine):
            ready = await _connectivity_module.check_database_connectivity()

        self.assertFalse(ready)
        connection.execute.assert_not_awaited()

    async def test_unexpected_result_returns_false(self):
        connection = make_connection(result=0)
        engine = make_engine(connection)

        with patch.object(_connectivity_module, "engine", engine):
            ready = await _connectivity_module.check_database_connectivity()

        self.assertFalse(ready)
        connection.__aexit__.assert_awaited_once()


class ReadinessEndpointTests(unittest.TestCase):
    def test_ready_returns_200_when_database_check_succeeds(self):
        check = AsyncMock(return_value=True)

        with patch.object(_main_module, "check_database_connectivity", check):
            with TestClient(_main_module.app) as client:
                response = client.get("/ready")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {"status": "ready", "database": "ok"},
        )
        check.assert_awaited_once_with()

    def test_ready_returns_503_when_database_check_fails(self):
        check = AsyncMock(return_value=False)

        with patch.object(_main_module, "check_database_connectivity", check):
            with TestClient(_main_module.app) as client:
                response = client.get("/ready")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(
            response.json(),
            {"status": "not_ready", "database": "unavailable"},
        )
        check.assert_awaited_once_with()

    def test_ready_failure_does_not_expose_exception_details_or_secrets(self):
        secret = "super-secret-database-password"
        error = OperationalError(
            "SELECT 1",
            {},
            RuntimeError(
                "postgresql+asyncpg://test_user:"
                f"{secret}@database.internal:5432/test_db"
            ),
        )
        connection = make_connection(error=error)
        engine = make_engine(connection)

        with patch.object(_connectivity_module, "engine", engine):
            with TestClient(_main_module.app) as client:
                response = client.get("/ready")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(
            response.json(),
            {"status": "not_ready", "database": "unavailable"},
        )
        self.assertNotIn(secret, response.text)
        self.assertNotIn("OperationalError", response.text)
        self.assertNotIn("postgresql+asyncpg", response.text)
        self.assertNotIn("SELECT 1", response.text)

    def test_ready_returns_503_when_database_connection_is_refused(self):
        connection = make_connection()
        connection.__aenter__ = AsyncMock(
            side_effect=ConnectionRefusedError("connection refused")
        )
        engine = make_engine(connection)

        with patch.object(_connectivity_module, "engine", engine):
            with TestClient(_main_module.app) as client:
                response = client.get("/ready")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(
            response.json(),
            {"status": "not_ready", "database": "unavailable"},
        )
        self.assertNotIn("ConnectionRefusedError", response.text)
        self.assertNotIn("connection refused", response.text)

    def test_health_does_not_call_database_check(self):
        check = AsyncMock(
            side_effect=AssertionError("health check queried the database")
        )

        with patch.object(_main_module, "check_database_connectivity", check):
            with TestClient(_main_module.app) as client:
                response = client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "healthy"})
        check.assert_not_awaited()


if __name__ == "__main__":
    unittest.main()
