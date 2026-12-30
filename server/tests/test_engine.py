import asyncio
import os
import unittest
from unittest.mock import AsyncMock, patch

from sqlalchemy.ext.asyncio import AsyncEngine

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

LOCAL_DATABASE_URL = (
    "postgresql+asyncpg://test_user:test_password@localhost:5432/test_db"
)
SUPABASE_DATABASE_URL = (
    "postgresql+asyncpg://postgres.project_ref:supabase_password@"
    "aws-0-region.pooler.supabase.com:5432/postgres?ssl=require"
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
_main_module = None
_saved_environment = {}


def setUpModule():
    global _engine_module, _main_module, _saved_environment

    _saved_environment = {
        name: os.environ.get(name) for name in CONFIG_ENV_VARS
    }
    for name in CONFIG_ENV_VARS:
        os.environ.pop(name, None)
    os.environ.update(TEST_ENV)
    get_settings.cache_clear()

    import app.db.engine as engine_module
    import app.main as main_module

    _engine_module = engine_module
    _main_module = main_module


def tearDownModule():
    get_settings.cache_clear()
    for name, value in _saved_environment.items():
        if value is None:
            os.environ.pop(name, None)
        else:
            os.environ[name] = value


def make_settings(**overrides):
    values = {
        "database_url": LOCAL_DATABASE_URL,
        "secret_key": VALID_SECRET_KEY,
        "debug": False,
        "database_source": "local",
        "db_pool_size": 5,
        "db_max_overflow": 10,
        "db_pool_timeout": 30.0,
        "db_pool_recycle": 1800,
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)


def dispose(engine):
    asyncio.run(engine.dispose())


class EngineFactoryTests(unittest.TestCase):
    def test_application_engine_instance_is_created(self):
        self.assertIsInstance(_engine_module.engine, AsyncEngine)

    def test_factory_uses_selected_database_url_and_engine_options(self):
        settings = make_settings(
            debug=True,
            db_pool_size=7,
            db_max_overflow=3,
            db_pool_timeout=12.5,
            db_pool_recycle=900,
        )
        sentinel = object()

        with patch.object(
            _engine_module, "create_async_engine", return_value=sentinel
        ) as create_async_engine:
            result = _engine_module.create_database_engine(settings)

        self.assertIs(result, sentinel)
        create_async_engine.assert_called_once_with(
            settings.database_url.get_secret_value(),
            echo=True,
            pool_pre_ping=True,
            pool_size=7,
            max_overflow=3,
            pool_timeout=12.5,
            pool_recycle=900,
        )

    def test_local_configuration_uses_local_database_url(self):
        settings = make_settings(database_source="local")
        engine = _engine_module.create_database_engine(settings)

        try:
            self.assertEqual(engine.url.drivername, "postgresql+asyncpg")
            self.assertEqual(engine.url.host, "localhost")
            self.assertEqual(engine.url.port, 5432)
            self.assertEqual(engine.url.database, "test_db")
            self.assertEqual(engine.url.username, "test_user")
        finally:
            dispose(engine)

    def test_render_postgresql_url_is_supported_by_asyncpg_engine(self):
        settings = make_settings(
            database_url=(
                "postgresql://test_user:test_password@render-host:5432/test_db"
                "?sslmode=require"
            )
        )
        engine = _engine_module.create_database_engine(settings)

        try:
            self.assertEqual(engine.url.drivername, "postgresql+asyncpg")
            self.assertEqual(engine.url.host, "render-host")
            self.assertEqual(engine.url.port, 5432)
            self.assertEqual(engine.url.database, "test_db")
            self.assertEqual(engine.url.query.get("ssl"), "require")
            _, connect_args = engine.dialect.create_connect_args(engine.url)
            self.assertEqual(connect_args["ssl"], "require")
            self.assertNotIn("sslmode", connect_args)
        finally:
            dispose(engine)

    def test_supabase_configuration_uses_selected_supabase_database_url(self):
        settings = make_settings(
            database_source="supabase",
            supabase_database_url=SUPABASE_DATABASE_URL,
        )
        engine = _engine_module.create_database_engine(settings)

        try:
            self.assertEqual(
                settings.database_url.get_secret_value(), SUPABASE_DATABASE_URL
            )
            self.assertEqual(engine.url.drivername, "postgresql+asyncpg")
            self.assertEqual(engine.url.host, "aws-0-region.pooler.supabase.com")
            self.assertEqual(engine.url.port, 5432)
            self.assertEqual(engine.url.database, "postgres")
            self.assertEqual(engine.url.username, "postgres.project_ref")
        finally:
            dispose(engine)

    def test_sql_logging_follows_debug_setting(self):
        for debug in (False, True):
            with self.subTest(debug=debug):
                engine = _engine_module.create_database_engine(
                    make_settings(debug=debug)
                )
                try:
                    self.assertIs(engine.echo, debug)
                finally:
                    dispose(engine)

    def test_pool_settings_are_applied_to_real_engine(self):
        engine = _engine_module.create_database_engine(
            make_settings(
                db_pool_size=7,
                db_max_overflow=3,
                db_pool_timeout=12.5,
                db_pool_recycle=900,
            )
        )

        try:
            self.assertEqual(engine.pool.size(), 7)
            self.assertEqual(engine.pool._max_overflow, 3)
            self.assertEqual(engine.pool._timeout, 12.5)
            self.assertEqual(engine.pool._recycle, 900)
        finally:
            dispose(engine)

    def test_engine_construction_does_not_open_database_connection(self):
        settings = make_settings()

        with patch(
            "asyncpg.connect",
            side_effect=AssertionError("engine construction opened a connection"),
        ):
            engine = _engine_module.create_database_engine(settings)

        try:
            self.assertEqual(engine.pool.checkedout(), 0)
        finally:
            dispose(engine)


class EngineLifecycleTests(unittest.IsolatedAsyncioTestCase):
    async def test_dispose_engine_awaits_engine_disposal(self):
        fake_engine = AsyncMock()

        with patch.object(_engine_module, "engine", fake_engine):
            await _engine_module.dispose_engine()

        fake_engine.dispose.assert_awaited_once_with()

    async def test_lifespan_disposes_engine_during_shutdown(self):
        dispose_engine = AsyncMock()

        with patch.object(_main_module, "dispose_engine", dispose_engine):
            async with _main_module.lifespan(_main_module.app):
                dispose_engine.assert_not_awaited()

        dispose_engine.assert_awaited_once_with()


if __name__ == "__main__":
    unittest.main()
