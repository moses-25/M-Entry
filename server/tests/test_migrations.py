import ast
import asyncio
import importlib.util
import os
import re
import subprocess
import sys
import unittest
import uuid
from pathlib import Path
from unittest.mock import MagicMock, patch

from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import delete, func, insert, inspect, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import get_settings
from app.models import Base

SERVER_DIR = Path(__file__).resolve().parents[1]
ALEMBIC_INI = SERVER_DIR / "alembic.ini"
VERSIONS_DIR = SERVER_DIR / "migrations" / "versions"
INITIAL_REVISION = "f9b0b7e24790"
REVISION_FILE = (
    VERSIONS_DIR / f"{INITIAL_REVISION}_initial_schema_baseline.py"
)
SCHEMA_REVISION = "82fa28a30bcf"
SCHEMA_REVISION_FILE = (
    VERSIONS_DIR
    / f"{SCHEMA_REVISION}_create_user_and_organization_tables.py"
)
ROLE_SEED_REVISION = "9a8e0b7390e1"
ROLE_SEED_REVISION_FILE = (
    VERSIONS_DIR / f"{ROLE_SEED_REVISION}_seed_system_roles.py"
)

SYSTEM_ROLE_NAMES = (
    "ADMINISTRATOR",
    "ORGANIZER",
    "ATTENDEE",
    "USHER",
)
APPLICATION_TABLES = (
    "organizations",
    "roles",
    "users",
    "organization_members",
    "user_roles",
)
VOLUNTEER_ROLE_NAME = "VOLUNTEER"
TEST_DATABASE_NAME_PATTERN = re.compile(
    r"(?:^|[_-])test(?:[_-]|$)",
    re.IGNORECASE,
)
EXPECTED_COLUMNS = {
    "organizations": (
        ("organization_id", "UUID", None, False, None),
        ("organization_name", "VARCHAR(255)", None, False, None),
        ("description", "TEXT", None, True, None),
        ("contact_email", "VARCHAR(255)", None, True, None),
        ("contact_phone", "VARCHAR(20)", None, True, None),
        ("status", "VARCHAR(30)", None, False, "'ACTIVE'"),
        ("created_at", "TIMESTAMP", True, False, "now()"),
        ("updated_at", "TIMESTAMP", True, False, "now()"),
    ),
    "roles": (
        ("role_id", "INTEGER", None, False, "<sequence>"),
        ("role_name", "VARCHAR(50)", None, False, None),
        ("description", "TEXT", None, True, None),
        ("created_at", "TIMESTAMP", True, False, "now()"),
    ),
    "users": (
        ("user_id", "UUID", None, False, None),
        ("first_name", "VARCHAR(100)", None, False, None),
        ("last_name", "VARCHAR(100)", None, False, None),
        ("email", "VARCHAR(255)", None, False, None),
        ("phone_number", "VARCHAR(20)", None, False, None),
        ("password_hash", "VARCHAR(255)", None, False, None),
        ("account_status", "VARCHAR(30)", None, False, "'ACTIVE'"),
        ("email_verified_at", "TIMESTAMP", True, True, None),
        ("created_at", "TIMESTAMP", True, False, "now()"),
        ("updated_at", "TIMESTAMP", True, False, "now()"),
    ),
    "organization_members": (
        ("membership_id", "UUID", None, False, None),
        ("organization_id", "UUID", None, False, None),
        ("user_id", "UUID", None, False, None),
        ("organization_role", "VARCHAR(20)", None, False, None),
        ("membership_status", "VARCHAR(30)", None, False, "'ACTIVE'"),
        ("joined_at", "TIMESTAMP", True, False, "now()"),
    ),
    "user_roles": (
        ("user_role_id", "UUID", None, False, None),
        ("user_id", "UUID", None, False, None),
        ("role_id", "INTEGER", None, False, None),
        ("assigned_at", "TIMESTAMP", True, False, "now()"),
    ),
}
EXPECTED_PRIMARY_KEYS = {
    "organizations": ("pk_organizations", ("organization_id",)),
    "roles": ("pk_roles", ("role_id",)),
    "users": ("pk_users", ("user_id",)),
    "organization_members": (
        "pk_organization_members",
        ("membership_id",),
    ),
    "user_roles": ("pk_user_roles", ("user_role_id",)),
}
EXPECTED_FOREIGN_KEYS = {
    "organizations": (),
    "roles": (),
    "users": (),
    "organization_members": (
        (
            "fk_organization_members_organization_id_organizations",
            ("organization_id",),
            "organizations",
            ("organization_id",),
            "CASCADE",
        ),
        (
            "fk_organization_members_user_id_users",
            ("user_id",),
            "users",
            ("user_id",),
            "CASCADE",
        ),
    ),
    "user_roles": (
        (
            "fk_user_roles_role_id_roles",
            ("role_id",),
            "roles",
            ("role_id",),
            "CASCADE",
        ),
        (
            "fk_user_roles_user_id_users",
            ("user_id",),
            "users",
            ("user_id",),
            "CASCADE",
        ),
    ),
}
EXPECTED_UNIQUE_CONSTRAINTS = {
    "organizations": (),
    "roles": (("uq_roles_role_name", ("role_name",)),),
    "users": (
        ("uq_users_email", ("email",)),
        ("uq_users_phone_number", ("phone_number",)),
    ),
    "organization_members": (
        (
            "uq_organization_members_organization_id_user_id",
            ("organization_id", "user_id"),
        ),
    ),
    "user_roles": (
        ("uq_user_roles_user_id_role_id", ("user_id", "role_id")),
    ),
}
EXPECTED_INDEXES = {
    "organizations": (),
    "roles": (),
    "users": (),
    "organization_members": (
        ("ix_organization_members_user_id", ("user_id",), False),
    ),
    "user_roles": (
        ("ix_user_roles_role_id", ("role_id",), False),
    ),
}
EXPECTED_CHECK_TOKENS = {
    "organizations": {
        "ck_organizations_status": ("ACTIVE", "SUSPENDED", "DEACTIVATED"),
    },
    "roles": {},
    "users": {
        "ck_users_account_status": ("ACTIVE", "SUSPENDED", "DEACTIVATED"),
        "ck_users_email_lowercase": ("email", "lower("),
    },
    "organization_members": {
        "ck_organization_members_membership_status": (
            "ACTIVE",
            "SUSPENDED",
            "REMOVED",
        ),
        "ck_organization_members_organization_role": ("OWNER", "MANAGER"),
    },
    "user_roles": {},
}


def is_test_database_name(database_name: str) -> bool:
    return TEST_DATABASE_NAME_PATTERN.search(database_name) is not None


def load_script_directory() -> ScriptDirectory:
    return ScriptDirectory.from_config(Config(str(ALEMBIC_INI)))


def load_migration_module(path: Path, module_name: str):
    spec = importlib.util.spec_from_file_location(module_name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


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


def _normalize_default(default: object) -> str | None:
    if default is None:
        return None
    value = str(default)
    if value.startswith("nextval("):
        return "<sequence>"
    if value.startswith("'ACTIVE'::"):
        return "'ACTIVE'"
    return value


def _inspect_schema_snapshot(sync_connection) -> dict[str, dict]:
    inspector = inspect(sync_connection)
    table_names = sorted(
        set(inspector.get_table_names()) - {"alembic_version"}
    )
    snapshot = {}
    for table_name in table_names:
        columns = tuple(
            (
                column["name"],
                str(column["type"]),
                getattr(column["type"], "timezone", None),
                column["nullable"],
                _normalize_default(column["default"]),
            )
            for column in inspector.get_columns(table_name)
        )
        primary_key = inspector.get_pk_constraint(table_name)
        foreign_keys = tuple(
            sorted(
                (
                    foreign_key["name"],
                    tuple(foreign_key["constrained_columns"]),
                    foreign_key["referred_table"],
                    tuple(foreign_key["referred_columns"]),
                    foreign_key.get("options", {}).get("ondelete"),
                )
                for foreign_key in inspector.get_foreign_keys(table_name)
            )
        )
        unique_constraints = tuple(
            sorted(
                (
                    constraint["name"],
                    tuple(constraint["column_names"]),
                )
                for constraint in inspector.get_unique_constraints(table_name)
            )
        )
        indexes = tuple(
            sorted(
                (
                    index["name"],
                    tuple(index["column_names"]),
                    bool(index["unique"]),
                )
                for index in inspector.get_indexes(table_name)
                if not index.get("duplicates_constraint")
            )
        )
        checks = {
            constraint["name"]: constraint["sqltext"]
            for constraint in inspector.get_check_constraints(table_name)
        }
        snapshot[table_name] = {
            "columns": columns,
            "primary_key": (
                primary_key["name"],
                tuple(primary_key["constrained_columns"]),
            ),
            "foreign_keys": foreign_keys,
            "unique_constraints": unique_constraints,
            "indexes": indexes,
            "checks": checks,
        }
    return snapshot


async def fetch_schema_snapshot_async(
    database_url: str,
) -> dict[str, dict]:
    engine = create_async_engine(database_url, poolclass=NullPool)
    try:
        async with engine.connect() as connection:
            return await connection.run_sync(_inspect_schema_snapshot)
    finally:
        await engine.dispose()


def fetch_schema_snapshot(database_url: str) -> dict[str, dict]:
    return asyncio.run(fetch_schema_snapshot_async(database_url))


async def execute_statements_async(
    database_url: str,
    statements: list[object],
) -> None:
    engine = create_async_engine(database_url, poolclass=NullPool)
    try:
        async with engine.begin() as connection:
            for statement in statements:
                await connection.execute(statement)
    finally:
        await engine.dispose()


def execute_statements(database_url: str, statements: list[object]) -> None:
    asyncio.run(execute_statements_async(database_url, statements))


async def fetch_rows_async(
    database_url: str,
    statement: object,
) -> list[tuple]:
    engine = create_async_engine(database_url, poolclass=NullPool)
    try:
        async with engine.connect() as connection:
            result = await connection.execute(statement)
            return [tuple(row) for row in result.all()]
    finally:
        await engine.dispose()


def fetch_rows(database_url: str, statement: object) -> list[tuple]:
    return asyncio.run(fetch_rows_async(database_url, statement))


async def fetch_table_counts_async(
    database_url: str,
    tables: dict[str, object],
) -> dict[str, int]:
    engine = create_async_engine(database_url, poolclass=NullPool)
    try:
        async with engine.connect() as connection:
            counts = {}
            for table_name, table in tables.items():
                counts[table_name] = (
                    await connection.execute(
                        select(func.count()).select_from(table)
                    )
                ).scalar_one()
            return counts
    finally:
        await engine.dispose()


def fetch_table_counts(
    database_url: str,
    tables: dict[str, object],
) -> dict[str, int]:
    return asyncio.run(fetch_table_counts_async(database_url, tables))


class MigrationRevisionGraphTests(unittest.TestCase):
    def test_expected_revision_files_exist(self):
        revision_files = sorted(
            path.name for path in VERSIONS_DIR.glob("*.py")
        )

        self.assertEqual(
            revision_files,
            sorted(
                [
                    REVISION_FILE.name,
                    SCHEMA_REVISION_FILE.name,
                    ROLE_SEED_REVISION_FILE.name,
                ]
            ),
        )

    def test_revision_chain_is_linear_with_single_head(self):
        script = load_script_directory()
        schema_revision = script.get_revision(SCHEMA_REVISION)
        seed_revision = script.get_revision(ROLE_SEED_REVISION)

        self.assertIsNotNone(schema_revision)
        self.assertIsNotNone(seed_revision)
        self.assertEqual(schema_revision.down_revision, INITIAL_REVISION)
        self.assertEqual(seed_revision.down_revision, SCHEMA_REVISION)
        self.assertEqual(script.get_bases(), [INITIAL_REVISION])
        self.assertEqual(script.get_heads(), [ROLE_SEED_REVISION])
        self.assertEqual(
            {revision.revision for revision in script.walk_revisions()},
            {INITIAL_REVISION, SCHEMA_REVISION, ROLE_SEED_REVISION},
        )
        for revision in (schema_revision, seed_revision):
            self.assertTrue(callable(revision.module.upgrade))
            self.assertTrue(callable(revision.module.downgrade))

    def test_baseline_revision_metadata_can_be_loaded(self):
        script = load_script_directory()

        revision = script.get_revision(INITIAL_REVISION)

        self.assertIsNotNone(revision)
        self.assertEqual(revision.revision, INITIAL_REVISION)
        self.assertIsNone(revision.down_revision)
        self.assertEqual(revision.branch_labels, set())
        self.assertIsNone(revision.module.branch_labels)
        self.assertIsNone(revision.module.depends_on)
        self.assertTrue(revision.is_base)
        self.assertFalse(revision.is_head)
        self.assertTrue(callable(revision.module.upgrade))
        self.assertTrue(callable(revision.module.downgrade))

    def test_upgrade_and_downgrade_contain_no_schema_operations(self):
        assert_revision_contains_no_schema_operations(self)


class MigrationOnlineGuardUnitTests(unittest.TestCase):
    def assert_offline_rejected(
        self,
        path: Path,
        function_name: str,
    ) -> None:
        module = load_migration_module(path, f"_test_{path.stem}")
        fake_op = MagicMock()
        fake_op.get_context.return_value.as_sql = True
        with patch.object(module, "op", fake_op):
            with self.assertRaisesRegex(
                RuntimeError,
                "requires an online database connection",
            ):
                getattr(module, function_name)()
        fake_op.get_context.assert_called_once_with()
        fake_op.get_bind.assert_not_called()

    def test_schema_downgrade_guard_rejects_offline_mode(self):
        self.assert_offline_rejected(SCHEMA_REVISION_FILE, "downgrade")

    def test_role_seed_upgrade_guard_rejects_offline_mode(self):
        self.assert_offline_rejected(ROLE_SEED_REVISION_FILE, "upgrade")

    def test_role_seed_downgrade_guard_rejects_offline_mode(self):
        self.assert_offline_rejected(ROLE_SEED_REVISION_FILE, "downgrade")


class MigrationTestDatabaseNameGuardTests(unittest.TestCase):
    def test_delimited_test_database_names_are_accepted(self):
        for database_name in (
            "test",
            "m_entry_test",
            "test_m_entry",
            "m-entry-test",
            "M_ENTRY_TEST_CI",
            "test-2026",
        ):
            with self.subTest(database_name=database_name):
                self.assertTrue(is_test_database_name(database_name))

    def test_non_delimited_test_substrings_are_rejected(self):
        for database_name in (
            "",
            "latest",
            "contest",
            "attestation",
            "testing",
            "m_entry_testing",
            "m_entry",
            "m_entry_test2",
        ):
            with self.subTest(database_name=database_name):
                self.assertFalse(is_test_database_name(database_name))


@unittest.skipUnless(
    os.environ.get("RUN_DATABASE_INTEGRATION_TESTS") == "1",
    "Set RUN_DATABASE_INTEGRATION_TESTS=1 to run against local PostgreSQL",
)
class MigrationLifecycleIntegrationTests(unittest.TestCase):
    def setUp(self):
        settings = get_settings()
        if settings.database_source != "local":
            self.skipTest("DATABASE_SOURCE is not set to local")

        self.database_url = settings.database_url.get_secret_value()
        database_name = make_url(self.database_url).database or ""
        if not is_test_database_name(database_name):
            self.skipTest(
                "Refusing destructive migration tests against a database "
                "whose name does not identify it as a test database"
            )
        self.environment = os.environ.copy()
        self.environment["DATABASE_SOURCE"] = "local"
        self.environment["PYTHONPATH"] = str(SERVER_DIR)
        self.environment["PYTHONDONTWRITEBYTECODE"] = "1"
        self.tables = Base.metadata.tables
        self._prepare_clean_baseline()

    def run_alembic(self, *args: str) -> subprocess.CompletedProcess[str]:
        result = self._run_alembic_process(args)
        self.assertEqual(
            result.returncode,
            0,
            msg=(
                f"Alembic {' '.join(args)} failed; "
                f"stdout={result.stdout!r}; stderr={result.stderr!r}"
            ),
        )
        return result

    def run_alembic_expect_failure(
        self,
        *args: str,
        expected_message: str,
    ) -> subprocess.CompletedProcess[str]:
        result = self._run_alembic_process(args)
        self.assertNotEqual(
            result.returncode,
            0,
            msg=f"Alembic {' '.join(args)} unexpectedly succeeded",
        )
        self.assertIn(expected_message, result.stdout + result.stderr)
        return result

    def _run_alembic_process(
        self,
        args: tuple[str, ...],
    ) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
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

    def _prepare_clean_baseline(self) -> None:
        relations, _, versions = fetch_database_state(self.database_url)
        self.assertIn(
            versions,
            (
                (),
                (INITIAL_REVISION,),
                (SCHEMA_REVISION,),
                (ROLE_SEED_REVISION,),
            ),
            msg=f"Unexpected Alembic version state: {versions!r}",
        )
        if versions:
            self.run_alembic("downgrade", "base")
            relations, _, versions = fetch_database_state(self.database_url)
            self.assertEqual(versions, ())

        self.assertEqual(
            relations,
            (),
            msg=f"Unexpected relations before migration test: {relations!r}",
        )
        self.run_alembic("upgrade", INITIAL_REVISION)
        relations, version_table_exists, versions = fetch_database_state(
            self.database_url
        )
        self.assertTrue(version_table_exists)
        self.assertEqual(versions, (INITIAL_REVISION,))
        self.assertEqual(relations, ())

    def _restore_clean_baseline_after_guard_test(
        self,
        user_id: uuid.UUID,
        organization_id: uuid.UUID,
        membership_id: uuid.UUID,
        administrator_assignment_id: uuid.UUID,
        volunteer_assignment_id: uuid.UUID,
    ) -> None:
        _, _, versions = fetch_database_state(self.database_url)
        if versions not in {
            (),
            (INITIAL_REVISION,),
            (SCHEMA_REVISION,),
            (ROLE_SEED_REVISION,),
        }:
            raise AssertionError(
                "Refusing to clean guard-test fixtures from an unexpected "
                f"Alembic version state: {versions!r}"
            )

        if versions in {(SCHEMA_REVISION,), (ROLE_SEED_REVISION,)}:
            tables = self.tables
            roles_table = tables["roles"]
            user_roles_table = tables["user_roles"]
            execute_statements(
                self.database_url,
                [
                    delete(user_roles_table).where(
                        user_roles_table.c.user_role_id.in_(
                            (
                                administrator_assignment_id,
                                volunteer_assignment_id,
                            )
                        )
                    ),
                    delete(tables["organization_members"]).where(
                        tables["organization_members"].c.membership_id
                        == membership_id
                    ),
                    delete(tables["organizations"]).where(
                        tables["organizations"].c.organization_id
                        == organization_id
                    ),
                    delete(tables["users"]).where(
                        tables["users"].c.user_id == user_id
                    ),
                ],
            )
            fixture_role_names = [VOLUNTEER_ROLE_NAME]
            if versions == (SCHEMA_REVISION,):
                fixture_role_names.append("ATTENDEE")
            for role_name in fixture_role_names:
                role_rows = fetch_rows(
                    self.database_url,
                    select(roles_table.c.role_id).where(
                        roles_table.c.role_name == role_name
                    ),
                )
                if not role_rows:
                    continue
                role_id = role_rows[0][0]
                references = fetch_rows(
                    self.database_url,
                    select(user_roles_table.c.user_role_id)
                    .where(user_roles_table.c.role_id == role_id)
                    .limit(1),
                )
                if references:
                    raise RuntimeError(
                        "Refusing to remove guard-test fixture role "
                        f"{role_name} because it is referenced by user_roles"
                    )
                execute_statements(
                    self.database_url,
                    [
                        delete(roles_table).where(
                            roles_table.c.role_id == role_id
                        )
                    ],
                )

            expected_counts = {
                table_name: 0 for table_name in APPLICATION_TABLES
            }
            if versions == (ROLE_SEED_REVISION,):
                expected_counts["roles"] = len(SYSTEM_ROLE_NAMES)
            self.assertEqual(
                fetch_table_counts(
                    self.database_url,
                    {
                        table_name: tables[table_name]
                        for table_name in APPLICATION_TABLES
                    },
                ),
                expected_counts,
                msg=(
                    "Unrelated rows remain; refusing to remove them during "
                    "guard-test cleanup"
                ),
            )

        if versions:
            self.run_alembic("downgrade", "base")

        relations, version_table_exists, versions = fetch_database_state(
            self.database_url
        )
        self.assertTrue(version_table_exists)
        self.assertEqual(versions, ())
        self.assertEqual(relations, ())

    def assert_schema_matches_approved(self, snapshot: dict[str, dict]):
        self.assertEqual(set(snapshot), set(APPLICATION_TABLES))
        for table_name in APPLICATION_TABLES:
            table = snapshot[table_name]
            self.assertEqual(
                table["columns"],
                EXPECTED_COLUMNS[table_name],
                msg=f"Column mismatch on {table_name}",
            )
            self.assertEqual(
                table["primary_key"],
                EXPECTED_PRIMARY_KEYS[table_name],
                msg=f"Primary key mismatch on {table_name}",
            )
            self.assertEqual(
                table["foreign_keys"],
                EXPECTED_FOREIGN_KEYS[table_name],
                msg=f"Foreign key mismatch on {table_name}",
            )
            self.assertEqual(
                table["unique_constraints"],
                EXPECTED_UNIQUE_CONSTRAINTS[table_name],
                msg=f"Unique constraint mismatch on {table_name}",
            )
            self.assertEqual(
                table["indexes"],
                EXPECTED_INDEXES[table_name],
                msg=f"Index mismatch on {table_name}",
            )
            expected_checks = EXPECTED_CHECK_TOKENS[table_name]
            self.assertEqual(
                set(table["checks"]),
                set(expected_checks),
                msg=f"Check constraint mismatch on {table_name}",
            )
            for check_name, tokens in expected_checks.items():
                for token in tokens:
                    self.assertIn(token, table["checks"][check_name])

    def assert_roles(
        self,
        expected_names: tuple[str, ...],
        *,
        check_descriptions: bool = False,
    ) -> None:
        roles_table = self.tables["roles"]
        rows = fetch_rows(
            self.database_url,
            select(
                roles_table.c.role_name,
                roles_table.c.description,
                roles_table.c.created_at,
            ).order_by(roles_table.c.role_name),
        )
        self.assertEqual(
            tuple(row[0] for row in rows),
            tuple(sorted(expected_names)),
        )
        self.assertTrue(all(row[2] is not None for row in rows))
        if check_descriptions:
            self.assertTrue(all(row[1] is None for row in rows))

    def test_clean_schema_lifecycle_matches_approved_schema(self):
        self.run_alembic("upgrade", SCHEMA_REVISION)
        relations, _, versions = fetch_database_state(self.database_url)
        self.assertEqual(versions, (SCHEMA_REVISION,))
        snapshot = fetch_schema_snapshot(self.database_url)
        self.assert_schema_matches_approved(snapshot)
        roles_table = self.tables["roles"]
        self.assertEqual(
            fetch_rows(self.database_url, select(roles_table.c.role_name)),
            [],
        )

        self.run_alembic("upgrade", "head")
        _, _, versions = fetch_database_state(self.database_url)
        self.assertEqual(versions, (ROLE_SEED_REVISION,))
        self.assert_roles(SYSTEM_ROLE_NAMES, check_descriptions=True)
        current = self.run_alembic("current")
        self.assertIn(ROLE_SEED_REVISION, current.stdout)

        self.run_alembic("upgrade", "head")
        _, _, versions = fetch_database_state(self.database_url)
        self.assertEqual(versions, (ROLE_SEED_REVISION,))
        self.assert_roles(SYSTEM_ROLE_NAMES, check_descriptions=True)

        self.run_alembic("downgrade", "base")
        relations, version_table_exists, versions = fetch_database_state(
            self.database_url
        )
        self.assertTrue(version_table_exists)
        self.assertEqual(versions, ())
        self.assertEqual(relations, ())
        current = self.run_alembic("current")
        self.assertNotIn(ROLE_SEED_REVISION, current.stdout)

        self.run_alembic("upgrade", "head")
        relations, version_table_exists, versions = fetch_database_state(
            self.database_url
        )
        self.assertTrue(version_table_exists)
        self.assertEqual(versions, (ROLE_SEED_REVISION,))
        self.assertEqual(fetch_schema_snapshot(self.database_url), snapshot)
        self.assert_roles(SYSTEM_ROLE_NAMES, check_descriptions=True)
        current = self.run_alembic("current")
        self.assertIn(ROLE_SEED_REVISION, current.stdout)

    def test_seed_and_schema_guards_preserve_data(self):
        user_id = uuid.uuid4()
        organization_id = uuid.uuid4()
        membership_id = uuid.uuid4()
        administrator_assignment_id = uuid.uuid4()
        volunteer_assignment_id = uuid.uuid4()
        self.addCleanup(
            self._restore_clean_baseline_after_guard_test,
            user_id,
            organization_id,
            membership_id,
            administrator_assignment_id,
            volunteer_assignment_id,
        )
        self.run_alembic("upgrade", SCHEMA_REVISION)
        roles_table = self.tables["roles"]
        users_table = self.tables["users"]
        user_roles_table = self.tables["user_roles"]
        organizations_table = self.tables["organizations"]
        organization_members_table = self.tables["organization_members"]

        execute_statements(
            self.database_url,
            [insert(roles_table).values(role_name="ATTENDEE")],
        )
        self.run_alembic_expect_failure(
            "upgrade",
            "head",
            expected_message="canonical roles already exist",
        )
        _, _, versions = fetch_database_state(self.database_url)
        self.assertEqual(versions, (SCHEMA_REVISION,))
        self.assert_roles(("ATTENDEE",), check_descriptions=True)

        execute_statements(
            self.database_url,
            [delete(roles_table).where(roles_table.c.role_name == "ATTENDEE")],
        )
        self.run_alembic("upgrade", "head")
        self.assert_roles(SYSTEM_ROLE_NAMES, check_descriptions=True)

        execute_statements(
            self.database_url,
            [
                insert(roles_table).values(
                    role_name=VOLUNTEER_ROLE_NAME,
                    description="Unrelated role",
                )
            ],
        )
        role_rows = fetch_rows(
            self.database_url,
            select(roles_table.c.role_id, roles_table.c.role_name),
        )
        role_ids = {name: role_id for role_id, name in role_rows}
        execute_statements(
            self.database_url,
            [
                insert(users_table).values(
                    user_id=user_id,
                    first_name="Migration",
                    last_name="Guard",
                    email="migration.guard@example.com",
                    phone_number="+15550000001",
                    password_hash="test-password-hash",
                ),
                insert(organizations_table).values(
                    organization_id=organization_id,
                    organization_name="Migration Guard Organization",
                ),
                insert(organization_members_table).values(
                    membership_id=membership_id,
                    organization_id=organization_id,
                    user_id=user_id,
                    organization_role="OWNER",
                ),
                insert(user_roles_table).values(
                    user_role_id=administrator_assignment_id,
                    user_id=user_id,
                    role_id=role_ids["ADMINISTRATOR"],
                ),
                insert(user_roles_table).values(
                    user_role_id=volunteer_assignment_id,
                    user_id=user_id,
                    role_id=role_ids[VOLUNTEER_ROLE_NAME],
                ),
            ],
        )

        self.run_alembic_expect_failure(
            "downgrade",
            SCHEMA_REVISION,
            expected_message="referenced by user_roles",
        )
        _, _, versions = fetch_database_state(self.database_url)
        self.assertEqual(versions, (ROLE_SEED_REVISION,))
        self.assert_roles(
            SYSTEM_ROLE_NAMES + ("VOLUNTEER",),
            check_descriptions=False,
        )
        self.assertEqual(
            fetch_table_counts(
                self.database_url,
                {
                    "users": users_table,
                    "user_roles": user_roles_table,
                    "organizations": organizations_table,
                    "organization_members": organization_members_table,
                },
            ),
            {
                "users": 1,
                "user_roles": 2,
                "organizations": 1,
                "organization_members": 1,
            },
        )

        execute_statements(
            self.database_url,
            [
                delete(user_roles_table).where(
                    user_roles_table.c.role_id
                    == role_ids["ADMINISTRATOR"]
                )
            ],
        )
        self.run_alembic("downgrade", SCHEMA_REVISION)
        _, _, versions = fetch_database_state(self.database_url)
        self.assertEqual(versions, (SCHEMA_REVISION,))
        self.assert_roles(("VOLUNTEER",))
        volunteer = fetch_rows(
            self.database_url,
            select(roles_table.c.description).where(
                roles_table.c.role_name == "VOLUNTEER"
            ),
        )
        self.assertEqual(volunteer, [("Unrelated role",)])
        self.assertEqual(
            fetch_table_counts(
                self.database_url,
                {
                    "users": users_table,
                    "user_roles": user_roles_table,
                    "organizations": organizations_table,
                    "organization_members": organization_members_table,
                },
            ),
            {
                "users": 1,
                "user_roles": 1,
                "organizations": 1,
                "organization_members": 1,
            },
        )

        failure = self.run_alembic_expect_failure(
            "downgrade",
            "base",
            expected_message="application tables contain data",
        )
        for table_name in APPLICATION_TABLES:
            self.assertIn(table_name, failure.stdout + failure.stderr)
        _, _, versions = fetch_database_state(self.database_url)
        self.assertEqual(versions, (SCHEMA_REVISION,))
        self.assertEqual(
            fetch_table_counts(
                self.database_url,
                {
                    "organizations": organizations_table,
                    "roles": roles_table,
                    "users": users_table,
                    "organization_members": organization_members_table,
                    "user_roles": user_roles_table,
                },
            ),
            {table_name: 1 for table_name in APPLICATION_TABLES},
        )

        self._restore_clean_baseline_after_guard_test(
            user_id,
            organization_id,
            membership_id,
            administrator_assignment_id,
            volunteer_assignment_id,
        )


if __name__ == "__main__":
    unittest.main()
