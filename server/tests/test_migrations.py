import ast
import asyncio
import os
import subprocess
import sys
import unittest
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import get_settings

SERVER_DIR = Path(__file__).resolve().parents[1]
ALEMBIC_INI = SERVER_DIR / "alembic.ini"
VERSIONS_DIR = SERVER_DIR / "migrations" / "versions"
INITIAL_REVISION = "f9b0b7e24790"
REVISION_FILE = (
    VERSIONS_DIR / f"{INITIAL_REVISION}_initial_schema_baseline.py"
)


def load_script_directory() -> ScriptDirectory:
    return ScriptDirectory.from_config(Config(str(ALEMBIC_INI)))


def revision_function_bodies() -> dict[str, list[ast.stmt]]:
    tree = ast.parse(REVISION_FILE.read_text(encoding="utf-8"))
    bodies = {}
    for node in tree.body:
        if isinstance(node, ast.FunctionDef) and node.name in {
            "upgrade",
            "downgrade",
        }:
            body = list(node.body)
            if (
                body
                and isinstance(body[0], ast.Expr)
                and isinstance(body[0].value, ast.Constant)
                and isinstance(body[0].value.value, str)
            ):
                body = body[1:]
            bodies[node.name] = body
    return bodies


def assert_revision_contains_no_schema_operations(
    test_case: unittest.TestCase,
) -> None:
    bodies = revision_function_bodies()
    test_case.assertEqual(set(bodies), {"upgrade", "downgrade"})
    for function_name, body in bodies.items():
        test_case.assertEqual(
            len(body),
            1,
            msg=f"{function_name}() must contain only pass",
        )
        test_case.assertIsInstance(
            body[0],
            ast.Pass,
            msg=f"{function_name}() must not contain schema operations",
        )


async def fetch_database_state_async(
    database_url: str,
) -> tuple[tuple[tuple[str, str, str], ...], bool, tuple[str, ...]]:
    engine = create_async_engine(database_url, poolclass=NullPool)
    try:
        async with engine.connect() as connection:
            transaction = await connection.begin()
            try:
                await connection.execute(text("SET TRANSACTION READ ONLY"))
                relations = (await connection.execute(text(
                    "SELECT n.nspname, c.relname, c.relkind "
                    "FROM pg_class c "
                    "JOIN pg_namespace n ON n.oid = c.relnamespace "
                    "WHERE n.nspname NOT LIKE 'pg_%' "
                    "AND n.nspname <> 'information_schema' "
                    "AND c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f') "
                    "AND NOT ("
                    "n.nspname = 'public' AND c.relname = 'alembic_version'"
                    ") "
                    "ORDER BY n.nspname, c.relname, c.relkind"
                ))).all()
                version_table_exists = bool((await connection.execute(text(
                    "SELECT to_regclass('public.alembic_version') "
                    "IS NOT NULL"
                ))).scalar_one())
                versions = ()
                if version_table_exists:
                    versions = tuple((await connection.execute(text(
                        "SELECT version_num FROM public.alembic_version "
                        "ORDER BY version_num"
                    ))).scalars().all())
                return (
                    tuple(tuple(row) for row in relations),
                    version_table_exists,
                    versions,
                )
            finally:
                await transaction.rollback()
    finally:
        await engine.dispose()


def fetch_database_state(
    database_url: str,
) -> tuple[tuple[tuple[str, str, str], ...], bool, tuple[str, ...]]:
    return asyncio.run(fetch_database_state_async(database_url))


class InitialMigrationRevisionTests(unittest.TestCase):
    def test_exactly_one_initial_migration_revision_exists(self):
        revision_files = sorted(
            path.name for path in VERSIONS_DIR.glob("*.py")
        )

        self.assertTrue(REVISION_FILE.is_file())
        self.assertEqual(revision_files, [REVISION_FILE.name])

    def test_initial_revision_is_sole_base_and_head(self):
        script = load_script_directory()

        revisions = list(script.walk_revisions())

        self.assertEqual(
            [revision.revision for revision in revisions],
            [INITIAL_REVISION],
        )
        self.assertEqual(script.get_bases(), [INITIAL_REVISION])
        self.assertEqual(script.get_heads(), [INITIAL_REVISION])

    def test_initial_revision_metadata_can_be_loaded(self):
        script = load_script_directory()

        revision = script.get_revision(INITIAL_REVISION)

        self.assertIsNotNone(revision)
        self.assertEqual(revision.revision, INITIAL_REVISION)
        self.assertIsNone(revision.down_revision)
        self.assertEqual(revision.branch_labels, set())
        self.assertIsNone(revision.module.branch_labels)
        self.assertIsNone(revision.module.depends_on)
        self.assertTrue(revision.is_base)
        self.assertTrue(revision.is_head)
        self.assertTrue(callable(revision.module.upgrade))
        self.assertTrue(callable(revision.module.downgrade))

    def test_upgrade_and_downgrade_contain_no_schema_operations(self):
        assert_revision_contains_no_schema_operations(self)


@unittest.skipUnless(
    os.environ.get("RUN_DATABASE_INTEGRATION_TESTS") == "1",
    "Set RUN_DATABASE_INTEGRATION_TESTS=1 to run against local PostgreSQL",
)
class InitialMigrationLifecycleIntegrationTests(unittest.TestCase):
    def setUp(self):
        settings = get_settings()
        if settings.database_source != "local":
            self.skipTest("DATABASE_SOURCE is not set to local")

        self.database_url = settings.database_url.get_secret_value()
        self.environment = os.environ.copy()
        self.environment["DATABASE_SOURCE"] = "local"
        self.environment["PYTHONPATH"] = str(SERVER_DIR)
        self.environment["PYTHONDONTWRITEBYTECODE"] = "1"

    def run_alembic(self, *args: str) -> subprocess.CompletedProcess[str]:
        result = subprocess.run(
            [
                sys.executable,
                "-m",
                "alembic",
                "-c",
                str(ALEMBIC_INI),
                *args,
            ],
            cwd=str(SERVER_DIR),
            env=self.environment,
            capture_output=True,
            text=True,
            timeout=60,
        )
        self.assertEqual(
            result.returncode,
            0,
            msg=(
                f"Alembic {' '.join(args)} failed; "
                f"stdout={result.stdout!r}; stderr={result.stderr!r}"
            ),
        )
        return result

    def test_upgrade_downgrade_and_reapply_empty_baseline(self):
        assert_revision_contains_no_schema_operations(self)
        initial_relations, _, initial_versions = fetch_database_state(
            self.database_url
        )
        self.assertIn(
            initial_versions,
            ((), (INITIAL_REVISION,)),
            msg=(
                "Unexpected Alembic version state before lifecycle test: "
                f"{initial_versions!r}"
            ),
        )

        self.run_alembic("upgrade", "head")
        relations, version_table_exists, versions = fetch_database_state(
            self.database_url
        )
        self.assertTrue(version_table_exists)
        self.assertEqual(versions, (INITIAL_REVISION,))
        self.assertEqual(relations, initial_relations)
        current = self.run_alembic("current")
        self.assertIn(INITIAL_REVISION, current.stdout)

        self.run_alembic("downgrade", "base")
        relations, version_table_exists, versions = fetch_database_state(
            self.database_url
        )
        self.assertTrue(version_table_exists)
        self.assertEqual(versions, ())
        self.assertEqual(relations, initial_relations)
        current = self.run_alembic("current")
        self.assertNotIn(INITIAL_REVISION, current.stdout)

        self.run_alembic("upgrade", "head")
        relations, version_table_exists, versions = fetch_database_state(
            self.database_url
        )
        self.assertTrue(version_table_exists)
        self.assertEqual(versions, (INITIAL_REVISION,))
        self.assertEqual(relations, initial_relations)
        current = self.run_alembic("current")
        self.assertIn(INITIAL_REVISION, current.stdout)


if __name__ == "__main__":
    unittest.main()
