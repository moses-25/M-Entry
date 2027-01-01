import os
import unittest
from inspect import iscoroutinefunction
from unittest.mock import patch

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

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

_engine_module = None
_session_module = None
_saved_environment = {}


def setUpModule():
    global _engine_module, _session_module, _saved_environment

    _saved_environment = {
        name: os.environ.get(name) for name in CONFIG_ENV_VARS
    }
    for name in CONFIG_ENV_VARS:
        os.environ.pop(name, None)
    os.environ.update(TEST_ENV)
    get_settings.cache_clear()

    import app.db.engine as engine_module
    import app.db.session as session_module

    _engine_module = engine_module
    _session_module = session_module


def tearDownModule():
    get_settings.cache_clear()
    for name, value in _saved_environment.items():
        if value is None:
            os.environ.pop(name, None)
        else:
            os.environ[name] = value


class SessionFactoryConfigurationTests(unittest.TestCase):
    def test_factory_is_bound_to_existing_application_engine(self):
        factory = _session_module.async_session_factory

        self.assertIs(factory.kw["bind"], _engine_module.engine)

    def test_factory_uses_async_session(self):
        self.assertIs(_session_module.async_session_factory.class_, AsyncSession)

    def test_expire_on_commit_is_disabled(self):
        self.assertIs(
            _session_module.async_session_factory.kw["expire_on_commit"], False
        )

    def test_default_autoflush_is_enabled(self):
        self.assertIs(
            _session_module.async_session_factory.kw["autoflush"], True
        )

    def test_autocommit_is_not_configured(self):
        self.assertNotIn("autocommit", _session_module.async_session_factory.kw)

    def test_helper_uses_supplied_engine_and_session_options(self):
        bind = object()

        factory = _session_module.create_session_factory(bind)

        self.assertIs(factory.kw["bind"], bind)
        self.assertIs(factory.class_, AsyncSession)
        self.assertIs(factory.kw["expire_on_commit"], False)
        self.assertIs(factory.kw["autoflush"], True)
        self.assertNotIn("autocommit", factory.kw)


class SessionFactoryLifecycleTests(unittest.IsolatedAsyncioTestCase):
    async def test_factory_creates_valid_async_session(self):
        session = _session_module.async_session_factory()

        try:
            self.assertIsInstance(session, AsyncSession)
            self.assertIs(session.bind, _engine_module.engine)
            self.assertIs(session.sync_session.expire_on_commit, False)
            self.assertIs(session.sync_session.autoflush, True)
        finally:
            await session.close()

    async def test_multiple_calls_create_distinct_sessions(self):
        first = _session_module.async_session_factory()
        second = _session_module.async_session_factory()

        try:
            self.assertIsInstance(first, AsyncSession)
            self.assertIsInstance(second, AsyncSession)
            self.assertIsNot(first, second)
        finally:
            await first.close()
            await second.close()

    async def test_session_can_be_closed_asynchronously(self):
        session = _session_module.async_session_factory()

        self.assertTrue(iscoroutinefunction(session.close))

        await session.close()

    async def test_session_creation_does_not_open_database_connection(self):
        with patch(
            "asyncpg.connect",
            side_effect=AssertionError("session creation opened a connection"),
        ):
            session = _session_module.async_session_factory()

        try:
            self.assertIsInstance(session, AsyncSession)
        finally:
            await session.close()

    async def test_factory_returns_async_sessionmaker(self):
        self.assertIsInstance(
            _session_module.async_session_factory,
            async_sessionmaker,
        )


if __name__ == "__main__":
    unittest.main()
