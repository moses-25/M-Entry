import os
import subprocess
import sys
import unittest
import uuid
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    inspect,
)

from app.models import (
    Base,
    Organization,
    OrganizationMembership,
    User,
)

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
        self.assertIs(Organization.metadata, Base.metadata)
        self.assertIs(OrganizationMembership.metadata, Base.metadata)

        for table_name in (
            "organizations",
            "organization_members",
            "users",
            "user_roles",
        ):
            self.assertIn(table_name, Base.metadata.tables)

    def test_model_table_names(self):
        self.assertEqual(Organization.__tablename__, "organizations")
        self.assertEqual(
            OrganizationMembership.__tablename__,
            "organization_members",
        )


class OrganizationModelTests(unittest.TestCase):
    def setUp(self):
        self.table = Organization.__table__
        self.columns = self.table.c

    def test_organization_columns(self):
        self.assertEqual(
            set(self.columns.keys()),
            {
                "organization_id",
                "organization_name",
                "description",
                "contact_email",
                "contact_phone",
                "status",
                "created_at",
                "updated_at",
            },
        )

    def test_excluded_columns_are_absent(self):
        for name in ("owner_user_id", "type", "slug", "is_active"):
            self.assertNotIn(name, self.columns)

    def test_uuid_primary_key(self):
        column = self.columns.organization_id
        self.assertTrue(column.primary_key)
        self.assertIsInstance(column.type, Uuid)
        self.assertTrue(column.type.as_uuid)

    def test_uuid_default(self):
        assert_uuid4_default(self, self.columns.organization_id)

    def test_required_string_columns(self):
        expected_lengths = {
            "organization_name": 255,
            "status": 30,
        }

        for name, length in expected_lengths.items():
            column = self.columns[name]
            self.assertIsInstance(column.type, String)
            self.assertEqual(column.type.length, length)
            self.assertFalse(column.nullable)

    def test_nullable_contact_and_description_columns(self):
        description = self.columns.description
        self.assertIsInstance(description.type, Text)
        self.assertTrue(description.nullable)

        expected_lengths = {
            "contact_email": 255,
            "contact_phone": 20,
        }
        for name, length in expected_lengths.items():
            column = self.columns[name]
            self.assertIsInstance(column.type, String)
            self.assertEqual(column.type.length, length)
            self.assertTrue(column.nullable)
            self.assertFalse(column.unique)

    def test_no_unique_constraints(self):
        self.assertEqual(unique_constraint_names(self.table), set())
        for name in ("organization_name", "contact_email", "contact_phone"):
            self.assertFalse(self.columns[name].unique)

    def test_status_check_and_default(self):
        checks = check_constraints(self.table)

        self.assertEqual(
            checks["ck_organizations_status"],
            "status IN ('ACTIVE', 'SUSPENDED', 'DEACTIVATED')",
        )
        self.assertEqual(self.columns.status.default.arg, "ACTIVE")
        self.assertIsNotNone(self.columns.status.server_default)
        self.assertEqual(
            str(self.columns.status.server_default.arg),
            "'ACTIVE'",
        )

    def test_exact_check_constraint_set(self):
        self.assertEqual(
            set(check_constraints(self.table)),
            {"ck_organizations_status"},
        )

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

    def test_membership_relationship(self):
        relationships = inspect(Organization).relationships

        self.assertEqual(set(relationships.keys()), {"memberships"})
        relationship = relationships["memberships"]
        self.assertIs(relationship.mapper.class_, OrganizationMembership)
        self.assertEqual(relationship.back_populates, "organization")
        self.assertTrue(relationship.uselist)
        assert_delete_orphan_cascade(self, relationship)
        self.assertTrue(relationship.passive_deletes)


class OrganizationMembershipModelTests(unittest.TestCase):
    def setUp(self):
        self.table = OrganizationMembership.__table__
        self.columns = self.table.c

    def test_membership_columns(self):
        self.assertEqual(
            set(self.columns.keys()),
            {
                "membership_id",
                "organization_id",
                "user_id",
                "organization_role",
                "membership_status",
                "joined_at",
            },
        )

    def test_excluded_columns_are_absent(self):
        for name in ("is_active", "owner_user_id"):
            self.assertNotIn(name, self.columns)

    def test_uuid_primary_key_and_foreign_key_types(self):
        self.assertTrue(self.columns.membership_id.primary_key)
        for name in ("membership_id", "organization_id", "user_id"):
            self.assertIsInstance(self.columns[name].type, Uuid)
            self.assertTrue(self.columns[name].type.as_uuid)

    def test_uuid_default(self):
        assert_uuid4_default(self, self.columns.membership_id)

    def test_required_columns_are_not_nullable(self):
        for name in (
            "organization_id",
            "user_id",
            "organization_role",
            "membership_status",
            "joined_at",
        ):
            self.assertFalse(self.columns[name].nullable)

    def test_organization_role_string_and_check(self):
        column = self.columns.organization_role
        self.assertIsInstance(column.type, String)
        self.assertEqual(column.type.length, 20)
        self.assertEqual(
            check_constraints(self.table)[
                "ck_organization_members_organization_role"
            ],
            "organization_role IN ('OWNER', 'MANAGER')",
        )

    def test_membership_status_check_and_default(self):
        column = self.columns.membership_status
        self.assertIsInstance(column.type, String)
        self.assertEqual(column.type.length, 30)
        self.assertEqual(
            check_constraints(self.table)[
                "ck_organization_members_membership_status"
            ],
            "membership_status IN ('ACTIVE', 'SUSPENDED', 'REMOVED')",
        )
        self.assertEqual(column.default.arg, "ACTIVE")
        self.assertIsNotNone(column.server_default)
        self.assertEqual(str(column.server_default.arg), "'ACTIVE'")

    def test_exact_check_constraint_set(self):
        self.assertEqual(
            set(check_constraints(self.table)),
            {
                "ck_organization_members_organization_role",
                "ck_organization_members_membership_status",
            },
        )

    def test_foreign_keys_cascade(self):
        organization_fk = next(
            iter(self.columns.organization_id.foreign_keys)
        )
        user_fk = next(iter(self.columns.user_id.foreign_keys))

        self.assertEqual(
            organization_fk.constraint.name,
            "fk_organization_members_organization_id_organizations",
        )
        self.assertEqual(
            organization_fk.target_fullname,
            "organizations.organization_id",
        )
        self.assertEqual(organization_fk.ondelete, "CASCADE")

        self.assertEqual(
            user_fk.constraint.name,
            "fk_organization_members_user_id_users",
        )
        self.assertEqual(user_fk.target_fullname, "users.user_id")
        self.assertEqual(user_fk.ondelete, "CASCADE")

    def test_composite_unique_membership_constraint(self):
        unique_constraints = {
            constraint.name: constraint
            for constraint in self.table.constraints
            if isinstance(constraint, UniqueConstraint)
        }

        self.assertEqual(
            set(unique_constraints.keys()),
            {"uq_organization_members_organization_id_user_id"},
        )
        constraint = unique_constraints[
            "uq_organization_members_organization_id_user_id"
        ]
        self.assertEqual(
            [column.name for column in constraint.columns],
            ["organization_id", "user_id"],
        )

    def test_user_id_index_only(self):
        indexes = {index.name: index for index in self.table.indexes}

        self.assertEqual(
            set(indexes.keys()),
            {"ix_organization_members_user_id"},
        )
        self.assertEqual(
            [
                column.name
                for column in indexes[
                    "ix_organization_members_user_id"
                ].columns
            ],
            ["user_id"],
        )

    def test_joined_at_timestamp(self):
        column = self.columns.joined_at
        self.assertIsInstance(column.type, DateTime)
        self.assertTrue(column.type.timezone)
        assert_now_server_default(self, column)
        self.assertIsNone(column.onupdate)

    def test_user_and_organization_relationships(self):
        relationships = inspect(OrganizationMembership).relationships

        self.assertEqual(set(relationships.keys()), {"user", "organization"})

        user_relationship = relationships["user"]
        self.assertIs(user_relationship.mapper.class_, User)
        self.assertEqual(
            user_relationship.back_populates,
            "organization_memberships",
        )
        self.assertFalse(user_relationship.uselist)

        organization_relationship = relationships["organization"]
        self.assertIs(
            organization_relationship.mapper.class_,
            Organization,
        )
        self.assertEqual(
            organization_relationship.back_populates,
            "memberships",
        )
        self.assertFalse(organization_relationship.uselist)


class UserOrganizationMembershipRelationshipTests(unittest.TestCase):
    def test_user_organization_membership_relationship(self):
        relationships = inspect(User).relationships

        self.assertEqual(
            set(relationships.keys()),
            {"role_assignments", "organization_memberships"},
        )
        relationship = relationships["organization_memberships"]
        self.assertIs(relationship.mapper.class_, OrganizationMembership)
        self.assertEqual(relationship.back_populates, "user")
        self.assertTrue(relationship.uselist)
        assert_delete_orphan_cascade(self, relationship)
        self.assertTrue(relationship.passive_deletes)


class OrganizationMembershipReactivationTests(unittest.TestCase):
    def setUp(self):
        self.membership_id = uuid.uuid4()
        self.organization_id = uuid.uuid4()
        self.user_id = uuid.uuid4()
        self.joined_at = datetime(
            2026,
            1,
            15,
            9,
            30,
            tzinfo=timezone.utc,
        )
        self.membership = OrganizationMembership(
            membership_id=self.membership_id,
            organization_id=self.organization_id,
            user_id=self.user_id,
            organization_role="MANAGER",
            membership_status="REMOVED",
            joined_at=self.joined_at,
        )

    def test_reactivate_restores_status_and_preserves_row(self):
        self.membership.reactivate()

        self.assertEqual(self.membership.membership_status, "ACTIVE")
        self.assertEqual(self.membership.organization_role, "MANAGER")
        self.assertEqual(self.membership.membership_id, self.membership_id)
        self.assertEqual(
            self.membership.organization_id,
            self.organization_id,
        )
        self.assertEqual(self.membership.user_id, self.user_id)
        self.assertIs(self.membership.joined_at, self.joined_at)

    def test_reactivate_updates_role_when_supplied(self):
        self.membership.reactivate(organization_role="OWNER")

        self.assertEqual(self.membership.membership_status, "ACTIVE")
        self.assertEqual(self.membership.organization_role, "OWNER")
        self.assertEqual(self.membership.membership_id, self.membership_id)
        self.assertIs(self.membership.joined_at, self.joined_at)


class ModelImportIsolationTests(unittest.TestCase):
    def test_model_import_does_not_require_configuration_or_database(self):
        script = (
            "import sys\n"
            "import app.models\n"
            "from app.models import Base, Organization, "
            "OrganizationMembership\n"
            "assert {'organizations', 'organization_members'}.issubset("
            "Base.metadata.tables)\n"
            "for module in ('fastapi', 'app.core.config', 'app.db.engine',\n"
            "               'app.db.session', 'app.db.dependencies'):\n"
            "    assert module not in sys.modules, module\n"
            "print('organization_models_import_isolated')\n"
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
        self.assertIn(
            "organization_models_import_isolated",
            result.stdout,
        )


if __name__ == "__main__":
    unittest.main()
