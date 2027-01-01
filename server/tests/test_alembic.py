import asyncio
import importlib.util
import os
import subprocess
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

from alembic.config import Config
from sqlalchemy import pool

from app.core.config import Settings
from app.models import Base

SERVER_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = SERVER_DIR.parent
ALEMBIC_INI = SERVER_DIR / "alembic.ini"
MIGRATIONS_DIR = SERVER_DIR / "migrations"
ENV_FILE = MIGRATIONS_DIR / "env.py"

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


def make_settings(**overrides):
    values = {
        "database_source": "local",
        "database_url": LOCAL_DATABASE_URL,
        "supabase_database_url": "",
        "secret_key": VALID_SECRET_KEY,
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)


def make_fake_alembic_context(offline):
    transaction = MagicMock()
    transaction.__enter__ = MagicMock(return_value=None)
    transaction.__exit__ = MagicMock(return_value=False)

    context = MagicMock()
    context.config = types.SimpleNamespace(config_file_name=None)
    context.is_offline_mode.return_value = offline
    context.begin_transaction.return_value = transaction
    return context


def load_env_module(settings=None):
    settings = settings or make_settings()
    fake_context = make_fake_alembic_context(offline=True)

    fake_alembic = types.ModuleType("alembic")
    fake_alembic.__path__ = []
    fake_alembic.context = fake_context

    fake_config_module = types.ModuleType("app.core.config")
    fake_config_module.get_settings = MagicMock(return_value=settings)

    module_name = "_alembic_env_test_module"
    spec = importlib.util.spec_from_file_location(module_name, ENV_FILE)
    module = importlib.util.module_from_spec(spec)

    with patch.dict(
        sys.modules,
        {
            "alembic": fake_alembic,
            "alembic.context": fake_context,
            "app.core.config": fake_config_module,
        },
    ):
        spec.loader.exec_module(module)

    return module, fake_context


def make_engine(connection, dispose_error=None):
    connect_context = MagicMock()
    connect_context.__aenter__ = AsyncMock(return_value=connection)
    connect_context.__aexit__ = AsyncMock(return_value=False)

    engine = MagicMock()
    engine.connect.return_value = connect_context
    engine.dispose = AsyncMock(side_effect=dispose_error)
    return engine, connect_context


class AlembicConfigDiscoveryTests(unittest.TestCase):
    def test_alembic_config_discovers_script_location(self):
        config = Config(str(ALEMBIC_INI))

        script_location = Path(
            config.get_main_option("script_location")
        ).resolve()
        prepend_sys_path = Path(
            config.get_main_option("prepend_sys_path")
        ).resolve()

        self.assertEqual(script_location, MIGRATIONS_DIR)
        self.assertEqual(prepend_sys_path, SERVER_DIR)

    def test_migration_directory_contains_required_files(self):
        self.assertTrue(ENV_FILE.is_file())
        self.assertTrue((MIGRATIONS_DIR / "script.py.mako").is_file())
        self.assertTrue((MIGRATIONS_DIR / "versions").is_dir())

    def test_alembic_ini_contains_no_database_credentials(self):
        text = ALEMBIC_INI.read_text(encoding="utf-8")

        for line in text.splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith(("#", ";")):
                continue
            self.assertNotIn("://", stripped)
            self.assertNotIn("sqlalchemy.url", stripped.lower())
            self.assertNotIn("postgresql", stripped.lower())

        config = Config(str(ALEMBIC_INI))
        self.assertFalse(config.get_main_option("sqlalchemy.url"))

    def run_alembic_heads(self, args, cwd):
        environment = {
            name: value
            for name, value in os.environ.items()
            if name not in CONFIG_ENV_VARS
        }
        environment["PYTHONDONTWRITEBYTECODE"] = "1"
        return subprocess.run(
            [sys.executable, "-m", "alembic", *args, "heads"],
            cwd=str(cwd),
            env=environment,
            capture_output=True,
            text=True,
            timeout=30,
        )

    def test_alembic_config_loads_from_server_directory(self):
        result = self.run_alembic_heads([], SERVER_DIR)

        self.assertEqual(result.returncode, 0)

    def test_alembic_config_loads_from_repository_root(self):
        result = self.run_alembic_heads(
            ["-c", "server/alembic.ini"], REPO_ROOT
        )

        self.assertEqual(result.returncode, 0)

    def test_migration_context_does_not_import_application_runtime(self):
        script = (
            "import contextlib\n"
            "import sys\n"
            "import types\n"
            "import runpy\n"
            "fake_context = types.ModuleType('alembic.context')\n"
            "class DummyContext:\n"
            "    config = types.SimpleNamespace(config_file_name=None)\n"
            "    @staticmethod\n"
            "    def is_offline_mode():\n"
            "        return True\n"
            "    @staticmethod\n"
            "    def configure(**kwargs):\n"
            "        pass\n"
            "    @staticmethod\n"
            "    def begin_transaction():\n"
            "        return contextlib.nullcontext()\n"
            "    @staticmethod\n"
            "    def run_migrations():\n"
            "        pass\n"
            "for name in ('config', 'is_offline_mode', 'configure',\n"
            "             'begin_transaction', 'run_migrations'):\n"
            "    setattr(fake_context, name, getattr(DummyContext, name))\n"
            "fake_alembic = types.ModuleType('alembic')\n"
            "fake_alembic.__path__ = []\n"
            "fake_alembic.context = fake_context\n"
            "fake_config = types.ModuleType('app.core.config')\n"
            "class DummySettings:\n"
            "    class database_url:\n"
            "        @staticmethod\n"
            "        def get_secret_value():\n"
            "            return 'postgresql+asyncpg://test:test@localhost/test'\n"
            "fake_config.get_settings = lambda: DummySettings()\n"
            "sys.modules['alembic'] = fake_alembic\n"
            "sys.modules['alembic.context'] = fake_context\n"
            "sys.modules['app.core.config'] = fake_config\n"
            "runpy.run_path('migrations/env.py', run_name='alembic_env')\n"
            "for module in ('fastapi', 'app.main', 'app.db.engine',\n"
            "               'app.db.session', 'app.db.dependencies'):\n"
            "    assert module not in sys.modules, module\n"
            "print('alembic_env_isolated')\n"
        )
        environment = {
            name: value
            for name, value in os.environ.items()
            if name not in CONFIG_ENV_VARS
        }
        environment["PYTHONPATH"] = str(SERVER_DIR)
        environment["PYTHONDONTWRITEBYTECODE"] = "1"

        result = subprocess.run(
            [sys.executable, "-c", script],
            cwd=str(SERVER_DIR),
            env=environment,
            capture_output=True,
            text=True,
            timeout=30,
        )

        self.assertEqual(
            result.returncode,
            0,
            msg=f"stdout={result.stdout!r}; stderr={result.stderr!r}",
        )
        self.assertIn("alembic_env_isolated", result.stdout)

    def test_models_package_imports_without_database_configuration(self):
        script = (
            "import sys\n"
            "import app.models\n"
            "from app.models import Base\n"
            "assert Base.metadata is Base.registry.metadata\n"
            "for module in ('fastapi', 'app.core.config', 'app.db.engine',\n"
            "               'app.db.session', 'app.db.dependencies'):\n"
            "    assert module not in sys.modules, module\n"
            "print('models_import_isolated')\n"
        )
        environment = {
            name: value
            for name, value in os.environ.items()
            if name not in CONFIG_ENV_VARS
        }
        environment["PYTHONPATH"] = str(SERVER_DIR)
        environment["PYTHONDONTWRITEBYTECODE"] = "1"

        result = subprocess.run(
            [sys.executable, "-c", script],
            cwd=str(SERVER_DIR),
            env=environment,
            capture_output=True,
            text=True,
            timeout=30,
        )

        self.assertEqual(
            result.returncode,
            0,
            msg=f"stdout={result.stdout!r}; stderr={result.stderr!r}",
        )
        self.assertIn("models_import_isolated", result.stdout)


class AlembicMetadataConfigurationTests(unittest.TestCase):
    def test_target_metadata_is_exact_shared_base_metadata(self):
        module, _ = load_env_module()

        self.assertIs(module.target_metadata, Base.metadata)


class AlembicSettingsTests(unittest.TestCase):
    def test_local_settings_select_local_database_url(self):
        module, _ = load_env_module()
        settings = make_settings(
            database_source="local",
            database_url=LOCAL_DATABASE_URL,
            supabase_database_url=SUPABASE_DATABASE_URL,
        )

        with patch.object(module, "get_settings", return_value=settings):
            self.assertEqual(module._get_database_url(), LOCAL_DATABASE_URL)

    def test_supabase_settings_select_supabase_database_url(self):
        module, _ = load_env_module()
        settings = make_settings(
            database_source="supabase",
            database_url=LOCAL_DATABASE_URL,
            supabase_database_url=SUPABASE_DATABASE_URL,
        )

        with patch.object(module, "get_settings", return_value=settings):
            self.assertEqual(
                module._get_database_url(), SUPABASE_DATABASE_URL
            )


class AlembicAsyncExecutionTests(unittest.IsolatedAsyncioTestCase):
    async def test_async_engine_uses_selected_url_and_null_pool(self):
        module, fake_context = load_env_module()
        fake_context.reset_mock()
        settings = make_settings()
        connection = MagicMock()
        connection.run_sync = AsyncMock()
        engine, _ = make_engine(connection)

        with patch.object(
            module, "get_settings", return_value=settings
        ), patch.object(
            module, "create_async_engine", return_value=engine
        ) as create_engine:
            await module.run_async_migrations()

        create_engine.assert_called_once_with(
            LOCAL_DATABASE_URL,
            poolclass=pool.NullPool,
        )

    async def test_migration_context_uses_run_sync_connection(self):
        module, fake_context = load_env_module()
        fake_context.reset_mock()
        settings = make_settings()
        connection = MagicMock()

        async def run_sync(callback):
            callback(connection)

        connection.run_sync = AsyncMock(side_effect=run_sync)
        engine, _ = make_engine(connection)

        with patch.object(
            module, "get_settings", return_value=settings
        ), patch.object(
            module, "create_async_engine", return_value=engine
        ):
            await module.run_async_migrations()

        connection.run_sync.assert_awaited_once_with(
            module.do_run_migrations
        )
        fake_context.configure.assert_called_once_with(
            connection=connection,
            target_metadata=Base.metadata,
            compare_type=True,
            compare_server_default=False,
            include_schemas=False,
        )
        fake_context.begin_transaction.assert_called_once_with()
        fake_context.run_migrations.assert_called_once_with()

    async def test_engine_is_disposed_after_success(self):
        module, fake_context = load_env_module()
        fake_context.reset_mock()
        settings = make_settings()
        connection = MagicMock()
        connection.run_sync = AsyncMock()
        engine, connect_context = make_engine(connection)

        with patch.object(
            module, "get_settings", return_value=settings
        ), patch.object(
            module, "create_async_engine", return_value=engine
        ):
            await module.run_async_migrations()

        engine.dispose.assert_awaited_once_with()
        connect_context.__aexit__.assert_awaited_once()

    async def test_engine_is_disposed_when_migration_execution_fails(self):
        module, fake_context = load_env_module()
        fake_context.reset_mock()
        settings = make_settings()
        connection = MagicMock()
        connection.run_sync = AsyncMock(
            side_effect=RuntimeError("migration failed")
        )
        engine, connect_context = make_engine(connection)

        with patch.object(
            module, "get_settings", return_value=settings
        ), patch.object(
            module, "create_async_engine", return_value=engine
        ):
            with self.assertRaisesRegex(RuntimeError, "migration failed"):
                await module.run_async_migrations()

        engine.dispose.assert_awaited_once_with()
        connect_context.__aexit__.assert_awaited_once()


class AlembicOfflineExecutionTests(unittest.TestCase):
    def test_offline_mode_configures_url_without_creating_engine(self):
        module, fake_context = load_env_module()
        settings = make_settings()
        fake_context.reset_mock()

        with patch.object(
            module, "get_settings", return_value=settings
        ), patch.object(module, "create_async_engine") as create_engine:
            module.run_migrations_offline()

        create_engine.assert_not_called()
        fake_context.configure.assert_called_once_with(
            url=LOCAL_DATABASE_URL,
            target_metadata=Base.metadata,
            compare_type=True,
            compare_server_default=False,
            include_schemas=False,
            literal_binds=True,
            dialect_opts={"paramstyle": "named"},
        )
        fake_context.begin_transaction.assert_called_once_with()
        fake_context.run_migrations.assert_called_once_with()


@unittest.skipUnless(
    os.environ.get("RUN_DATABASE_INTEGRATION_TESTS") == "1",
    "Set RUN_DATABASE_INTEGRATION_TESTS=1 to run against local PostgreSQL",
)
class AlembicDatabaseIntegrationTests(unittest.TestCase):
    def build_environment(self):
        environment = {
            name: value
            for name, value in os.environ.items()
            if name not in CONFIG_ENV_VARS
        }
        environment["PYTHONPATH"] = str(SERVER_DIR)
        environment["PYTHONDONTWRITEBYTECODE"] = "1"
        return environment

    def test_alembic_current_connects_to_local_database(self):
        environment = self.build_environment()
        source_check = subprocess.run(
            [
                sys.executable,
                "-c",
                (
                    "from app.core.config import get_settings\n"
                    "settings = get_settings()\n"
                    "if settings.database_source != 'local':\n"
                    "    print('database_source=not_local')\n"
                    "    raise SystemExit(2)\n"
                    "print('database_source=local')\n"
                ),
            ],
            cwd=str(SERVER_DIR),
            env=environment,
            capture_output=True,
            text=True,
            timeout=30,
        )
        if source_check.returncode == 2:
            self.skipTest("DATABASE_SOURCE is not set to local")

        self.assertEqual(
            source_check.returncode,
            0,
            msg="Could not load local database settings",
        )

        result = subprocess.run(
            [
                sys.executable,
                "-m",
                "alembic",
                "-c",
                str(ALEMBIC_INI),
                "current",
            ],
            cwd=str(SERVER_DIR),
            env=environment,
            capture_output=True,
            text=True,
            timeout=60,
        )

        self.assertEqual(
            result.returncode,
            0,
            msg=(
                "Alembic could not connect to the configured local "
                f"PostgreSQL database (exit code {result.returncode})"
            ),
        )


if __name__ == "__main__":
    unittest.main()
