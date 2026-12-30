import os
import subprocess
import sys
import unittest
from pathlib import Path

from sqlalchemy import Integer, MetaData, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.db.base import NAMING_CONVENTION, Base

SERVER_DIR = Path(__file__).resolve().parents[1]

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


class DeclarativeBaseConfigurationTests(unittest.TestCase):
    def test_base_inherits_declarative_base(self):
        self.assertTrue(issubclass(Base, DeclarativeBase))

    def test_base_uses_shared_metadata_instance(self):
        self.assertIsInstance(Base.metadata, MetaData)
        self.assertIs(Base.metadata, Base.registry.metadata)

    def test_metadata_uses_expected_naming_convention(self):
        self.assertEqual(
            dict(Base.metadata.naming_convention), NAMING_CONVENTION
        )
        for key in ("ix", "uq", "ck", "fk", "pk"):
            self.assertIn(key, Base.metadata.naming_convention)

    def test_models_package_exposes_shared_base(self):
        from app.models import Base as ModelsBase

        self.assertIs(ModelsBase, Base)


class DeclarativeBaseRegistryTests(unittest.TestCase):
    def test_subclass_shares_base_metadata(self):
        class MetadataProbe(Base):
            __tablename__ = "test_base_metadata_probe"
            id: Mapped[int] = mapped_column(Integer, primary_key=True)

        self.addCleanup(
            Base.metadata.remove,
            Base.metadata.tables[MetadataProbe.__tablename__],
        )

        self.assertIs(MetadataProbe.metadata, Base.metadata)

    def test_mapped_subclass_registers_table_and_constraint_names(self):
        class RegistryProbe(Base):
            __tablename__ = "test_base_registry_probe"
            id: Mapped[int] = mapped_column(Integer, primary_key=True)
            name: Mapped[str] = mapped_column(String(50), unique=True)

        table = Base.metadata.tables[RegistryProbe.__tablename__]
        self.addCleanup(Base.metadata.remove, table)

        self.assertIn(RegistryProbe.__tablename__, Base.metadata.tables)
        self.assertIn(
            "pk_test_base_registry_probe",
            {constraint.name for constraint in table.constraints},
        )
        self.assertIn(
            "uq_test_base_registry_probe_name",
            {constraint.name for constraint in table.constraints},
        )


class BaseImportIsolationTests(unittest.TestCase):
    def test_import_does_not_require_config_or_construct_engine(self):
        script = (
            "import sys\n"
            "from app.db.base import Base\n"
            "assert 'app.db.engine' not in sys.modules\n"
            "assert 'app.db.session' not in sys.modules\n"
            "assert 'app.db.connectivity' not in sys.modules\n"
            "assert 'app.core.config' not in sys.modules\n"
            "print('base_import_isolated')\n"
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
        self.assertIn("base_import_isolated", result.stdout)


if __name__ == "__main__":
    unittest.main()
