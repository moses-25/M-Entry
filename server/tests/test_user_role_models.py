import os
import subprocess
import sys
import unittest
import uuid
from pathlib import Path

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    inspect,
)

from app.models import Base, Role, User, UserRole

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

EXPECTED_DELETE_ORPHAN_CASCADE = {
    "delete",
    "delete-orphan",
    "expunge",
    "merge",
    "refresh-expire",
    "save-update",
}


def unique_constraint_names(table):
    return {
        constraint.name
        for constraint in table.constraints
        if isinstance(constraint, UniqueConstraint)
    }


def check_constraints(table):
    return {
        constraint.name: str(constraint.sqltext)
        for constraint in table.constraints
        if isinstance(constraint, CheckConstraint)
    }


def assert_delete_orphan_cascade(testcase, relationship):
    testcase.assertEqual(set(relationship.cascade), EXPECTED_DELETE_ORPHAN_CASCADE)


def assert_now_server_default(testcase, column):
    testcase.assertIsNotNone(column.server_default)
    testcase.assertEqual(str(column.server_default.arg), "now()")


def assert_uuid4_default(testcase, column):
    default = column.default
    testcase.assertIsNotNone(default)
    testcase.assertTrue(callable(default.arg))
    testcase.assertEqual(default.arg.__module__, "uuid")
    testcase.assertEqual(default.arg.__name__, "uuid4")

    value = default.arg(None)
    testcase.assertIsInstance(value, uuid.UUID)
    testcase.assertEqual(value.version, 4)


class ModelRegistrationTests(unittest.TestCase):
    def test_all_models_are_registered_with_shared_metadata(self):
        self.assertIs(User.metadata, Base.metadata)
        self.assertIs(Role.metadata, Base.metadata)
        self.assertIs(UserRole.metadata, Base.metadata)

        for table_name in ("users", "roles", "user_roles"):
            self.assertIn(table_name, Base.metadata.tables)

    def test_model_table_names(self):
        self.assertEqual(User.__tablename__, "users")
        self.assertEqual(Role.__tablename__, "roles")
        self.assertEqual(UserRole.__tablename__, "user_roles")


class UserModelTests(unittest.TestCase):
    def setUp(self):
        self.table = User.__table__
        self.columns = self.table.c

    def test_user_columns(self):
        self.assertEqual(
            set(self.columns.keys()),
            {
                "user_id",
                "first_name",
                "last_name",
                "email",
                "phone_number",
                "password_hash",
                "account_status",
                "email_verified_at",
                "created_at",
                "updated_at",
            },
        )

    def test_uuid_primary_key(self):
        self.assertTrue(self.columns.user_id.primary_key)
        self.assertIsInstance(self.columns.user_id.type, Uuid)
        self.assertTrue(self.columns.user_id.type.as_uuid)

    def test_required_string_columns(self):
        expected_lengths = {
            "first_name": 100,
            "last_name": 100,
            "email": 255,
            "phone_number": 20,
            "password_hash": 255,
            "account_status": 30,
        }

        for name, length in expected_lengths.items():
            column = self.columns[name]
            self.assertIsInstance(column.type, String)
            self.assertEqual(column.type.length, length)
            self.assertFalse(column.nullable)

    def test_email_and_phone_are_unique(self):
        self.assertTrue(self.columns.email.unique)
        self.assertTrue(self.columns.phone_number.unique)
        self.assertEqual(
            unique_constraint_names(self.table),
            {"uq_users_email", "uq_users_phone_number"},
        )

    def test_account_status_check_and_default(self):
        checks = check_constraints(self.table)

        self.assertEqual(
            checks["ck_users_account_status"],
            "account_status IN ('ACTIVE', 'SUSPENDED', 'DEACTIVATED')",
        )
        self.assertEqual(self.columns.account_status.default.arg, "ACTIVE")
        self.assertIsNotNone(self.columns.account_status.server_default)
        self.assertEqual(
            str(self.columns.account_status.server_default.arg),
            "'ACTIVE'",
        )

    def test_email_lowercase_check(self):
        checks = check_constraints(self.table)

        self.assertEqual(
            checks["ck_users_email_lowercase"],
            "email = lower(email)",
        )

    def test_exact_check_constraint_set(self):
        self.assertEqual(
            set(check_constraints(self.table)),
            {"ck_users_account_status", "ck_users_email_lowercase"},
        )

    def test_email_verification_is_nullable_timestamp(self):
        column = self.columns.email_verified_at
        self.assertIsInstance(column.type, DateTime)
        self.assertTrue(column.type.timezone)
        self.assertTrue(column.nullable)

    def test_created_and_updated_timestamps(self):
        for name in ("created_at", "updated_at"):
            column = self.columns[name]
            self.assertIsInstance(column.type, DateTime)
            self.assertTrue(column.type.timezone)
            self.assertFalse(column.nullable)
            assert_now_server_default(self, column)

        self.assertIsNotNone(self.columns.updated_at.onupdate)
        self.assertEqual(
            str(self.columns.updated_at.onupdate.arg),
            "now()",
        )

    def test_uuid_default(self):
        assert_uuid4_default(self, self.columns.user_id)

    def test_no_plaintext_password_column(self):
        self.assertNotIn("password", self.columns)
        self.assertIn("password_hash", self.columns)

    def test_user_role_assignment_relationship(self):
        relationships = inspect(User).relationships

        self.assertEqual(
            set(relationships.keys()),
            {"role_assignments", "organization_memberships"},
        )
        relationship = relationships["role_assignments"]
        self.assertIs(relationship.mapper.class_, UserRole)
        self.assertEqual(relationship.back_populates, "user")
        self.assertTrue(relationship.uselist)
        assert_delete_orphan_cascade(self, relationship)
        self.assertTrue(relationship.passive_deletes)


class RoleModelTests(unittest.TestCase):
    def setUp(self):
        self.table = Role.__table__
        self.columns = self.table.c

    def test_role_columns(self):
        self.assertEqual(
            set(self.columns.keys()),
            {"role_id", "role_name", "description", "created_at"},
        )

    def test_integer_primary_key(self):
        self.assertTrue(self.columns.role_id.primary_key)
        self.assertIsInstance(self.columns.role_id.type, Integer)
        self.assertTrue(self.columns.role_id.autoincrement)

    def test_role_name_is_unique_string(self):
        column = self.columns.role_name
        self.assertIsInstance(column.type, String)
        self.assertEqual(column.type.length, 50)
        self.assertFalse(column.nullable)
        self.assertTrue(column.unique)
        self.assertEqual(unique_constraint_names(self.table), {"uq_roles_role_name"})

    def test_description_is_nullable_text(self):
        column = self.columns.description
        self.assertIsInstance(column.type, Text)
        self.assertTrue(column.nullable)

    def test_created_at_timestamp(self):
        column = self.columns.created_at
        self.assertIsInstance(column.type, DateTime)
        self.assertTrue(column.type.timezone)
        self.assertFalse(column.nullable)
        assert_now_server_default(self, column)

    def test_role_names_are_not_restricted_by_check_constraint(self):
        self.assertEqual(check_constraints(self.table), {})

    def test_user_assignment_relationship(self):
        relationships = inspect(Role).relationships

        self.assertEqual(set(relationships.keys()), {"user_assignments"})
        relationship = relationships["user_assignments"]
        self.assertIs(relationship.mapper.class_, UserRole)
        self.assertEqual(relationship.back_populates, "role")
        self.assertTrue(relationship.uselist)
        assert_delete_orphan_cascade(self, relationship)
        self.assertTrue(relationship.passive_deletes)


class UserRoleModelTests(unittest.TestCase):
    def setUp(self):
        self.table = UserRole.__table__
        self.columns = self.table.c

    def test_user_role_columns(self):
        self.assertEqual(
            set(self.columns.keys()),
            {"user_role_id", "user_id", "role_id", "assigned_at"},
        )

    def test_primary_key_and_foreign_key_types(self):
        self.assertTrue(self.columns.user_role_id.primary_key)
        self.assertIsInstance(self.columns.user_role_id.type, Uuid)
        self.assertIsInstance(self.columns.user_id.type, Uuid)
        self.assertIsInstance(self.columns.role_id.type, Integer)

        for name in ("user_id", "role_id", "assigned_at"):
            self.assertFalse(self.columns[name].nullable)

    def test_user_and_role_foreign_keys_cascade(self):
        user_fk = next(iter(self.columns.user_id.foreign_keys))
        role_fk = next(iter(self.columns.role_id.foreign_keys))

        self.assertEqual(user_fk.constraint.name, "fk_user_roles_user_id_users")
        self.assertEqual(user_fk.target_fullname, "users.user_id")
        self.assertEqual(user_fk.ondelete, "CASCADE")
        self.assertEqual(role_fk.constraint.name, "fk_user_roles_role_id_roles")
        self.assertEqual(role_fk.target_fullname, "roles.role_id")
        self.assertEqual(role_fk.ondelete, "CASCADE")

    def test_composite_unique_assignment_constraint(self):
        unique_constraints = {
            constraint.name: constraint
            for constraint in self.table.constraints
            if isinstance(constraint, UniqueConstraint)
        }

        self.assertEqual(
            set(unique_constraints.keys()),
            {"uq_user_roles_user_id_role_id"},
        )
        constraint = unique_constraints["uq_user_roles_user_id_role_id"]
        self.assertEqual(
            [column.name for column in constraint.columns],
            ["user_id", "role_id"],
        )

    def test_role_id_index(self):
        indexes = {index.name: index for index in self.table.indexes}

        self.assertEqual(set(indexes.keys()), {"ix_user_roles_role_id"})
        self.assertEqual(
            [column.name for column in indexes["ix_user_roles_role_id"].columns],
            ["role_id"],
        )

    def test_assigned_at_default(self):
        column = self.columns.assigned_at
        self.assertIsInstance(column.type, DateTime)
        self.assertTrue(column.type.timezone)
        assert_now_server_default(self, column)

    def test_uuid_default(self):
        assert_uuid4_default(self, self.columns.user_role_id)

    def test_user_and_role_relationships(self):
        relationships = inspect(UserRole).relationships

        self.assertEqual(set(relationships.keys()), {"user", "role"})

        user_relationship = relationships["user"]
        self.assertIs(user_relationship.mapper.class_, User)
        self.assertEqual(user_relationship.back_populates, "role_assignments")
        self.assertFalse(user_relationship.uselist)

        role_relationship = relationships["role"]
        self.assertIs(role_relationship.mapper.class_, Role)
        self.assertEqual(role_relationship.back_populates, "user_assignments")
        self.assertFalse(role_relationship.uselist)


class ModelImportIsolationTests(unittest.TestCase):
    def test_model_import_does_not_require_configuration_or_database(self):
        script = (
            "import sys\n"
            "import app.models\n"
            "from app.models import Base, Role, User, UserRole\n"
            "assert {'users', 'roles', 'user_roles'}.issubset("
            "Base.metadata.tables)\n"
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


if __name__ == "__main__":
    unittest.main()
