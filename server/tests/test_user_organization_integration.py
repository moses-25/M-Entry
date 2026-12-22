import asyncio
import os
import subprocess
import sys
import tempfile
import textwrap
import unittest
import uuid
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import selectinload
from sqlalchemy.pool import NullPool

from app.core.config import get_settings
from app.models import (
    Base,
    Organization,
    OrganizationMembership,
    Role,
    User,
    UserRole,
)

SERVER_DIR = Path(__file__).resolve().parents[1]

AUTOMATIC_CLEANUP_FAILURE_SCRIPT = textwrap.dedent(
    """
    import os
    import unittest
    from pathlib import Path

    from tests.test_user_organization_integration import (
        UserOrganizationIntegrationTestCase,
        build_user,
    )


    class AutomaticCleanupFailureProbe(
        UserOrganizationIntegrationTestCase
    ):
        async def test_uncaught_failure(self):
            Path(
                os.environ["USER_ORG_CLEANUP_SCHEMA_FILE"]
            ).write_text(self.schema_name, encoding="utf-8")
            await self.persist(build_user())
            self.fail("intentional uncaught failure")


    suite = unittest.defaultTestLoader.loadTestsFromTestCase(
        AutomaticCleanupFailureProbe
    )
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    raise SystemExit(0 if result.wasSuccessful() else 1)
    """
).strip()


def build_user(**overrides):
    suffix = uuid.uuid4().hex[:12]
    values = {
        "first_name": "Test",
        "last_name": "User",
        "email": f"user_{suffix}@example.com",
        "phone_number": f"+1555{suffix[:7]}",
        "password_hash": "hashed-password",
    }
    values.update(overrides)
    return User(**values)


def build_role(role_name=None, **overrides):
    values = {
        "role_name": role_name or f"ROLE_{uuid.uuid4().hex[:10].upper()}",
        "description": "Integration test role",
    }
    values.update(overrides)
    return Role(**values)


def build_organization(**overrides):
    suffix = uuid.uuid4().hex[:12]
    values = {
        "organization_name": f"Organization {suffix}",
    }
    values.update(overrides)
    return Organization(**values)


def assert_aware_datetime(testcase, value):
    testcase.assertIsInstance(value, datetime)
    testcase.assertIsNotNone(value.tzinfo)


@unittest.skipUnless(
    os.environ.get("RUN_DATABASE_INTEGRATION_TESTS") == "1",
    "Set RUN_DATABASE_INTEGRATION_TESTS=1 to run against local PostgreSQL",
)
class UserOrganizationIntegrationTestCase(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.schema_name = f"user_org_it_{uuid.uuid4().hex}"
        self.engine = None
        self.connection = None
        self.transaction = None

        settings = get_settings()
        if settings.database_source != "local":
            self.skipTest("DATABASE_SOURCE is not set to local")

        self.engine = create_async_engine(
            settings.database_url.get_secret_value(),
            poolclass=NullPool,
        )
        self.addAsyncCleanup(self._cleanup_resources)

        self.connection = await self.engine.connect()
        self.transaction = await self.connection.begin()
        await self.connection.execute(
            text(f'CREATE SCHEMA "{self.schema_name}"')
        )
        await self.connection.execute(
            text(f'SET LOCAL search_path TO "{self.schema_name}"')
        )
        await self.connection.run_sync(Base.metadata.create_all)

        self.session_factory = async_sessionmaker(
            bind=self.connection,
            class_=AsyncSession,
            expire_on_commit=False,
            join_transaction_mode="create_savepoint",
        )

    async def _cleanup_resources(self):
        try:
            if self.transaction is not None and self.transaction.is_active:
                await self.transaction.rollback()
        finally:
            self.transaction = None
            try:
                if self.connection is not None:
                    await self.connection.close()
            finally:
                self.connection = None
                engine = self.engine
                self.engine = None
                if engine is not None:
                    try:
                        async with engine.begin() as cleanup_connection:
                            await cleanup_connection.execute(
                                text(
                                    "DROP SCHEMA IF EXISTS "
                                    f'"{self.schema_name}" CASCADE'
                                )
                            )
                    finally:
                        await engine.dispose()

    async def persist(self, *objects):
        async with self.session_factory() as session:
            session.add_all(objects)
            await session.commit()
        if len(objects) == 1:
            return objects[0]
        return objects

    async def assert_integrity_error(
        self,
        *objects,
        constraint_name=None,
        sqlstate=None,
    ):
        async with self.session_factory() as session:
            session.add_all(objects)
            try:
                with self.assertRaises(IntegrityError) as context:
                    await session.flush()
                orig = context.exception.orig
                if sqlstate is not None:
                    self.assertEqual(
                        getattr(orig, "sqlstate", None),
                        sqlstate,
                    )
                if constraint_name is not None:
                    driver_error = getattr(orig, "orig", orig)
                    self.assertEqual(
                        getattr(driver_error, "constraint_name", None),
                        constraint_name,
                    )
            finally:
                await session.rollback()

    async def count_rows(self, model, *criteria):
        statement = select(func.count()).select_from(model)
        if criteria:
            statement = statement.where(*criteria)
        async with self.session_factory() as session:
            return await session.scalar(statement)

    async def schema_exists(self, schema_name):
        probe_engine = create_async_engine(
            get_settings().database_url.get_secret_value(),
            poolclass=NullPool,
        )
        try:
            async with probe_engine.connect() as connection:
                return await connection.scalar(
                    text(
                        "SELECT to_regnamespace(:schema_name) IS NOT NULL"
                    ),
                    {"schema_name": schema_name},
                )
        finally:
            await probe_engine.dispose()

    async def public_table_counts(self):
        table_names = (
            "organizations",
            "roles",
            "users",
            "organization_members",
            "user_roles",
        )
        counts = {}
        async with self.session_factory() as session:
            for table_name in table_names:
                exists = await session.scalar(
                    text("SELECT to_regclass(:qualified_name) IS NOT NULL"),
                    {"qualified_name": f"public.{table_name}"},
                )
                if exists:
                    counts[table_name] = await session.scalar(
                        text(f'SELECT count(*) FROM public."{table_name}"')
                    )
                else:
                    counts[table_name] = None
        return counts


class UserRoleModelIntegrationTests(UserOrganizationIntegrationTestCase):
    async def test_user_and_role_round_trip_defaults(self):
        user = build_user()
        role = build_role()

        await self.persist(user, role)

        async with self.session_factory() as session:
            loaded_user = await session.get(User, user.user_id)
            loaded_role = await session.get(Role, role.role_id)

        self.assertIsNotNone(loaded_user)
        self.assertEqual(loaded_user.user_id, user.user_id)
        self.assertEqual(loaded_user.user_id.version, 4)
        self.assertEqual(loaded_user.first_name, user.first_name)
        self.assertEqual(loaded_user.last_name, user.last_name)
        self.assertEqual(loaded_user.email, user.email)
        self.assertEqual(loaded_user.phone_number, user.phone_number)
        self.assertEqual(loaded_user.password_hash, "hashed-password")
        self.assertEqual(loaded_user.account_status, "ACTIVE")
        self.assertIsNone(loaded_user.email_verified_at)
        assert_aware_datetime(self, loaded_user.created_at)
        assert_aware_datetime(self, loaded_user.updated_at)

        self.assertIsNotNone(loaded_role)
        self.assertGreater(loaded_role.role_id, 0)
        self.assertEqual(loaded_role.role_name, role.role_name)
        self.assertEqual(loaded_role.description, "Integration test role")
        assert_aware_datetime(self, loaded_role.created_at)

    async def test_user_and_role_updates_persist(self):
        user = build_user()
        role = build_role()
        await self.persist(user, role)
        verified_at = datetime(
            2026,
            2,
            20,
            14,
            45,
            tzinfo=timezone.utc,
        )

        async with self.session_factory() as session:
            loaded_user = await session.get(User, user.user_id)
            loaded_role = await session.get(Role, role.role_id)
            loaded_user.first_name = "Updated"
            loaded_user.account_status = "SUSPENDED"
            loaded_user.email_verified_at = verified_at
            loaded_role.description = "Updated role description"
            await session.commit()

        async with self.session_factory() as session:
            reloaded_user = await session.get(User, user.user_id)
            reloaded_role = await session.get(Role, role.role_id)

        self.assertEqual(reloaded_user.first_name, "Updated")
        self.assertEqual(reloaded_user.account_status, "SUSPENDED")
        self.assertEqual(reloaded_user.email_verified_at, verified_at)
        self.assertEqual(
            reloaded_role.description,
            "Updated role description",
        )

    async def test_user_email_and_phone_constraints(self):
        existing_user = build_user(
            email="unique.user@example.com",
            phone_number="+15550000001",
        )
        await self.persist(existing_user)

        await self.assert_integrity_error(
            build_user(email=existing_user.email),
            constraint_name="uq_users_email",
            sqlstate="23505",
        )
        await self.assert_integrity_error(
            build_user(phone_number=existing_user.phone_number),
            constraint_name="uq_users_phone_number",
            sqlstate="23505",
        )
        await self.assert_integrity_error(
            build_user(email="UPPERCASE@example.com"),
            constraint_name="ck_users_email_lowercase",
            sqlstate="23514",
        )

        self.assertEqual(await self.count_rows(User), 1)

    async def test_user_account_status_constraint(self):
        active = build_user()
        suspended = build_user(account_status="SUSPENDED")
        deactivated = build_user(account_status="DEACTIVATED")
        await self.persist(active, suspended, deactivated)

        await self.assert_integrity_error(
            build_user(account_status="DISABLED"),
            constraint_name="ck_users_account_status",
            sqlstate="23514",
        )

        async with self.session_factory() as session:
            statuses = set(
                (
                    await session.scalars(
                        select(User.account_status)
                    )
                ).all()
            )

        self.assertEqual(
            statuses,
            {"ACTIVE", "SUSPENDED", "DEACTIVATED"},
        )
        self.assertEqual(await self.count_rows(User), 3)

    async def test_role_name_unique_constraint(self):
        role_name = f"ROLE_{uuid.uuid4().hex[:10].upper()}"
        await self.persist(build_role(role_name))

        await self.assert_integrity_error(
            build_role(role_name),
            constraint_name="uq_roles_role_name",
            sqlstate="23505",
        )

        self.assertEqual(await self.count_rows(Role), 1)

    async def test_multiple_system_roles_and_relationship_loading(self):
        primary_user = build_user()
        secondary_user = build_user()
        administrator = build_role("ADMINISTRATOR")
        organizer = build_role("ORGANIZER")
        await self.persist(
            primary_user,
            secondary_user,
            administrator,
            organizer,
        )

        await self.persist(
            UserRole(
                user_id=primary_user.user_id,
                role_id=administrator.role_id,
            ),
            UserRole(
                user_id=primary_user.user_id,
                role_id=organizer.role_id,
            ),
            UserRole(
                user_id=secondary_user.user_id,
                role_id=organizer.role_id,
            ),
        )

        async with self.session_factory() as session:
            loaded_user = await session.scalar(
                select(User)
                .where(User.user_id == primary_user.user_id)
                .options(
                    selectinload(User.role_assignments).selectinload(
                        UserRole.role
                    )
                )
            )

        self.assertIsNotNone(loaded_user)
        role_names = {
            assignment.role.role_name
            for assignment in loaded_user.role_assignments
        }
        self.assertEqual(role_names, {"ADMINISTRATOR", "ORGANIZER"})
        for assignment in loaded_user.role_assignments:
            assert_aware_datetime(self, assignment.assigned_at)

        async with self.session_factory() as session:
            loaded_role = await session.scalar(
                select(Role)
                .where(Role.role_id == organizer.role_id)
                .options(
                    selectinload(Role.user_assignments).selectinload(
                        UserRole.user
                    )
                )
            )

        self.assertIsNotNone(loaded_role)
        user_ids = {
            assignment.user.user_id
            for assignment in loaded_role.user_assignments
        }
        self.assertEqual(
            user_ids,
            {primary_user.user_id, secondary_user.user_id},
        )

    async def test_duplicate_user_role_assignment_rejected(self):
        user = build_user()
        role = build_role()
        await self.persist(user, role)
        await self.persist(
            UserRole(user_id=user.user_id, role_id=role.role_id)
        )

        await self.assert_integrity_error(
            UserRole(user_id=user.user_id, role_id=role.role_id),
            constraint_name="uq_user_roles_user_id_role_id",
            sqlstate="23505",
        )

        self.assertEqual(
            await self.count_rows(
                UserRole,
                UserRole.user_id == user.user_id,
                UserRole.role_id == role.role_id,
            ),
            1,
        )

    async def test_user_role_foreign_keys_reject_unknown_parents(self):
        user = build_user()
        role = build_role()
        await self.persist(user, role)

        await self.assert_integrity_error(
            UserRole(
                user_id=uuid.uuid4(),
                role_id=role.role_id,
            ),
            constraint_name="fk_user_roles_user_id_users",
            sqlstate="23503",
        )
        await self.assert_integrity_error(
            UserRole(
                user_id=user.user_id,
                role_id=role.role_id + 1000,
            ),
            constraint_name="fk_user_roles_role_id_roles",
            sqlstate="23503",
        )

        self.assertEqual(await self.count_rows(UserRole), 0)

    async def test_user_role_cascade_delete(self):
        user = build_user()
        first_role = build_role()
        second_role = build_role()
        await self.persist(user, first_role, second_role)
        await self.persist(
            UserRole(user_id=user.user_id, role_id=first_role.role_id),
            UserRole(user_id=user.user_id, role_id=second_role.role_id),
        )

        user_table = User.__table__
        async with self.session_factory() as session:
            await session.execute(
                delete(user_table).where(
                    user_table.c.user_id == user.user_id
                )
            )
            await session.commit()

        self.assertEqual(await self.count_rows(UserRole), 0)
        self.assertEqual(await self.count_rows(Role), 2)

        other_user = build_user()
        await self.persist(other_user)
        await self.persist(
            UserRole(
                user_id=other_user.user_id,
                role_id=first_role.role_id,
            )
        )

        role_table = Role.__table__
        async with self.session_factory() as session:
            await session.execute(
                delete(role_table).where(
                    role_table.c.role_id == first_role.role_id
                )
            )
            await session.commit()

        self.assertEqual(await self.count_rows(UserRole), 0)
        self.assertEqual(await self.count_rows(User), 1)


class OrganizationMembershipModelIntegrationTests(
    UserOrganizationIntegrationTestCase
):
    async def test_organization_round_trip_defaults(self):
        organization = build_organization()

        await self.persist(organization)

        async with self.session_factory() as session:
            loaded = await session.get(
                Organization,
                organization.organization_id,
            )

        self.assertIsNotNone(loaded)
        self.assertEqual(loaded.organization_id, organization.organization_id)
        self.assertEqual(loaded.organization_id.version, 4)
        self.assertEqual(
            loaded.organization_name,
            organization.organization_name,
        )
        self.assertIsNone(loaded.description)
        self.assertIsNone(loaded.contact_email)
        self.assertIsNone(loaded.contact_phone)
        self.assertEqual(loaded.status, "ACTIVE")
        assert_aware_datetime(self, loaded.created_at)
        assert_aware_datetime(self, loaded.updated_at)

    async def test_organization_updates_persist(self):
        organization = build_organization()
        await self.persist(organization)

        async with self.session_factory() as session:
            loaded = await session.get(
                Organization,
                organization.organization_id,
            )
            loaded.organization_name = "Updated Organization"
            loaded.description = "Updated organization description"
            loaded.contact_email = "contact@example.com"
            loaded.contact_phone = "+15551234567"
            loaded.status = "DEACTIVATED"
            await session.commit()

        async with self.session_factory() as session:
            reloaded = await session.get(
                Organization,
                organization.organization_id,
            )

        self.assertEqual(reloaded.organization_name, "Updated Organization")
        self.assertEqual(
            reloaded.description,
            "Updated organization description",
        )
        self.assertEqual(reloaded.contact_email, "contact@example.com")
        self.assertEqual(reloaded.contact_phone, "+15551234567")
        self.assertEqual(reloaded.status, "DEACTIVATED")

    async def test_organization_status_constraint(self):
        active = build_organization()
        suspended = build_organization(status="SUSPENDED")
        deactivated = build_organization(status="DEACTIVATED")
        await self.persist(active, suspended, deactivated)

        await self.assert_integrity_error(
            build_organization(status="ARCHIVED"),
            constraint_name="ck_organizations_status",
            sqlstate="23514",
        )

        async with self.session_factory() as session:
            statuses = set(
                (
                    await session.scalars(
                        select(Organization.status)
                    )
                ).all()
            )

        self.assertEqual(statuses, {"ACTIVE", "SUSPENDED", "DEACTIVATED"})
        self.assertEqual(await self.count_rows(Organization), 3)

    async def test_user_and_organization_membership_graph(self):
        primary_user = build_user()
        secondary_user = build_user()
        first_organization = build_organization()
        second_organization = build_organization()
        await self.persist(
            primary_user,
            secondary_user,
            first_organization,
            second_organization,
        )

        await self.persist(
            OrganizationMembership(
                organization_id=first_organization.organization_id,
                user_id=primary_user.user_id,
                organization_role="OWNER",
            ),
            OrganizationMembership(
                organization_id=second_organization.organization_id,
                user_id=primary_user.user_id,
                organization_role="MANAGER",
            ),
            OrganizationMembership(
                organization_id=first_organization.organization_id,
                user_id=secondary_user.user_id,
                organization_role="OWNER",
            ),
        )

        async with self.session_factory() as session:
            loaded_user = await session.scalar(
                select(User)
                .where(User.user_id == primary_user.user_id)
                .options(
                    selectinload(
                        User.organization_memberships
                    ).selectinload(OrganizationMembership.organization)
                )
            )

        self.assertIsNotNone(loaded_user)
        memberships = loaded_user.organization_memberships
        self.assertEqual(len(memberships), 2)
        organization_roles = {
            membership.organization_id: membership.organization_role
            for membership in memberships
        }
        self.assertEqual(
            organization_roles,
            {
                first_organization.organization_id: "OWNER",
                second_organization.organization_id: "MANAGER",
            },
        )
        for membership in memberships:
            self.assertEqual(membership.membership_status, "ACTIVE")
            assert_aware_datetime(self, membership.joined_at)

        async with self.session_factory() as session:
            loaded_organization = await session.scalar(
                select(Organization)
                .where(
                    Organization.organization_id
                    == first_organization.organization_id
                )
                .options(
                    selectinload(
                        Organization.memberships
                    ).selectinload(OrganizationMembership.user)
                )
            )

        self.assertIsNotNone(loaded_organization)
        organization_memberships = loaded_organization.memberships
        self.assertEqual(len(organization_memberships), 2)
        self.assertEqual(
            {
                membership.user.user_id
                for membership in organization_memberships
            },
            {primary_user.user_id, secondary_user.user_id},
        )
        self.assertEqual(
            {
                membership.organization_role
                for membership in organization_memberships
            },
            {"OWNER"},
        )

    async def test_duplicate_organization_membership_rejected(self):
        user = build_user()
        organization = build_organization()
        await self.persist(user, organization)
        await self.persist(
            OrganizationMembership(
                organization_id=organization.organization_id,
                user_id=user.user_id,
                organization_role="OWNER",
            )
        )

        await self.assert_integrity_error(
            OrganizationMembership(
                organization_id=organization.organization_id,
                user_id=user.user_id,
                organization_role="MANAGER",
            ),
            constraint_name=(
                "uq_organization_members_organization_id_user_id"
            ),
            sqlstate="23505",
        )

        self.assertEqual(
            await self.count_rows(
                OrganizationMembership,
                OrganizationMembership.organization_id
                == organization.organization_id,
                OrganizationMembership.user_id == user.user_id,
            ),
            1,
        )

    async def test_membership_foreign_keys_reject_unknown_parents(self):
        user = build_user()
        organization = build_organization()
        await self.persist(user, organization)

        await self.assert_integrity_error(
            OrganizationMembership(
                organization_id=uuid.uuid4(),
                user_id=user.user_id,
                organization_role="OWNER",
            ),
            constraint_name=(
                "fk_organization_members_organization_id_organizations"
            ),
            sqlstate="23503",
        )
        await self.assert_integrity_error(
            OrganizationMembership(
                organization_id=organization.organization_id,
                user_id=uuid.uuid4(),
                organization_role="OWNER",
            ),
            constraint_name="fk_organization_members_user_id_users",
            sqlstate="23503",
        )

        self.assertEqual(await self.count_rows(OrganizationMembership), 0)

    async def test_membership_role_and_status_constraints(self):
        first_user = build_user()
        second_user = build_user()
        third_user = build_user()
        first_organization = build_organization()
        second_organization = build_organization()
        await self.persist(
            first_user,
            second_user,
            third_user,
            first_organization,
            second_organization,
        )

        suspended_manager = OrganizationMembership(
            organization_id=first_organization.organization_id,
            user_id=first_user.user_id,
            organization_role="MANAGER",
            membership_status="SUSPENDED",
        )
        removed_owner = OrganizationMembership(
            organization_id=second_organization.organization_id,
            user_id=second_user.user_id,
            organization_role="OWNER",
            membership_status="REMOVED",
        )
        await self.persist(suspended_manager, removed_owner)

        await self.assert_integrity_error(
            OrganizationMembership(
                organization_id=first_organization.organization_id,
                user_id=third_user.user_id,
                organization_role="MEMBER",
            ),
            constraint_name=(
                "ck_organization_members_organization_role"
            ),
            sqlstate="23514",
        )
        await self.assert_integrity_error(
            OrganizationMembership(
                organization_id=second_organization.organization_id,
                user_id=third_user.user_id,
                organization_role="MANAGER",
                membership_status="PENDING",
            ),
            constraint_name=(
                "ck_organization_members_membership_status"
            ),
            sqlstate="23514",
        )

        async with self.session_factory() as session:
            loaded_suspended = await session.get(
                OrganizationMembership,
                suspended_manager.membership_id,
            )
            loaded_removed = await session.get(
                OrganizationMembership,
                removed_owner.membership_id,
            )

        self.assertEqual(loaded_suspended.organization_role, "MANAGER")
        self.assertEqual(loaded_suspended.membership_status, "SUSPENDED")
        assert_aware_datetime(self, loaded_suspended.joined_at)
        self.assertEqual(loaded_removed.organization_role, "OWNER")
        self.assertEqual(loaded_removed.membership_status, "REMOVED")
        assert_aware_datetime(self, loaded_removed.joined_at)
        self.assertEqual(await self.count_rows(OrganizationMembership), 2)

    async def test_organization_membership_cascade_delete(self):
        user = build_user()
        first_organization = build_organization()
        second_organization = build_organization()
        await self.persist(user, first_organization, second_organization)
        await self.persist(
            OrganizationMembership(
                organization_id=first_organization.organization_id,
                user_id=user.user_id,
                organization_role="OWNER",
            ),
            OrganizationMembership(
                organization_id=second_organization.organization_id,
                user_id=user.user_id,
                organization_role="MANAGER",
            ),
        )

        organization_table = Organization.__table__
        async with self.session_factory() as session:
            await session.execute(
                delete(organization_table).where(
                    organization_table.c.organization_id
                    == first_organization.organization_id
                )
            )
            await session.commit()

        remaining_memberships = await self.count_rows(OrganizationMembership)
        self.assertEqual(remaining_memberships, 1)
        self.assertEqual(
            await self.count_rows(
                OrganizationMembership,
                OrganizationMembership.organization_id
                == second_organization.organization_id,
            ),
            1,
        )
        self.assertEqual(await self.count_rows(Organization), 1)
        self.assertEqual(await self.count_rows(User), 1)

        user_table = User.__table__
        async with self.session_factory() as session:
            await session.execute(
                delete(user_table).where(
                    user_table.c.user_id == user.user_id
                )
            )
            await session.commit()

        self.assertEqual(await self.count_rows(OrganizationMembership), 0)
        self.assertEqual(await self.count_rows(Organization), 1)

    async def test_organization_membership_delete_persists(self):
        user = build_user()
        organization = build_organization()
        await self.persist(user, organization)
        membership = OrganizationMembership(
            organization_id=organization.organization_id,
            user_id=user.user_id,
            organization_role="OWNER",
        )
        await self.persist(membership)

        membership_table = OrganizationMembership.__table__
        async with self.session_factory() as session:
            await session.execute(
                delete(membership_table).where(
                    membership_table.c.membership_id
                    == membership.membership_id
                )
            )
            await session.commit()

        self.assertEqual(await self.count_rows(OrganizationMembership), 0)
        self.assertEqual(await self.count_rows(User), 1)
        self.assertEqual(await self.count_rows(Organization), 1)

    async def test_membership_reactivation_preserves_row_and_joined_at(self):
        user = build_user()
        organization = build_organization()
        await self.persist(user, organization)
        joined_at = datetime(
            2026,
            1,
            15,
            9,
            30,
            tzinfo=timezone.utc,
        )
        membership = OrganizationMembership(
            organization_id=organization.organization_id,
            user_id=user.user_id,
            organization_role="MANAGER",
            membership_status="REMOVED",
            joined_at=joined_at,
        )
        await self.persist(membership)
        membership_id = membership.membership_id

        async with self.session_factory() as session:
            loaded = await session.get(
                OrganizationMembership,
                membership_id,
            )
            self.assertEqual(loaded.joined_at, joined_at)
            loaded.reactivate()
            await session.commit()

        async with self.session_factory() as session:
            reactivated = await session.get(
                OrganizationMembership,
                membership_id,
            )
            self.assertEqual(reactivated.membership_id, membership_id)
            self.assertEqual(reactivated.membership_status, "ACTIVE")
            self.assertEqual(reactivated.organization_role, "MANAGER")
            self.assertEqual(reactivated.joined_at, joined_at)
            reactivated.membership_status = "REMOVED"
            await session.commit()

        async with self.session_factory() as session:
            reloaded = await session.get(
                OrganizationMembership,
                membership_id,
            )
            reloaded.reactivate(organization_role="OWNER")
            await session.commit()

        async with self.session_factory() as session:
            final_membership = await session.get(
                OrganizationMembership,
                membership_id,
            )

        self.assertEqual(final_membership.membership_id, membership_id)
        self.assertEqual(final_membership.membership_status, "ACTIVE")
        self.assertEqual(final_membership.organization_role, "OWNER")
        self.assertEqual(final_membership.joined_at, joined_at)
        self.assertEqual(
            await self.count_rows(
                OrganizationMembership,
                OrganizationMembership.organization_id
                == organization.organization_id,
                OrganizationMembership.user_id == user.user_id,
            ),
            1,
        )

    async def test_membership_relationship_loading_after_reload(self):
        user = build_user()
        organization = build_organization()
        await self.persist(user, organization)
        membership = OrganizationMembership(
            organization_id=organization.organization_id,
            user_id=user.user_id,
            organization_role="OWNER",
        )
        await self.persist(membership)

        async with self.session_factory() as session:
            loaded = await session.scalar(
                select(OrganizationMembership)
                .where(
                    OrganizationMembership.membership_id
                    == membership.membership_id
                )
                .options(
                    selectinload(OrganizationMembership.user),
                    selectinload(OrganizationMembership.organization),
                )
            )

        self.assertIsNotNone(loaded)
        self.assertEqual(loaded.user.user_id, user.user_id)
        self.assertEqual(
            loaded.organization.organization_id,
            organization.organization_id,
        )

    async def test_fixture_uses_unique_isolated_schema(self):
        self.assertTrue(self.schema_name.startswith("user_org_it_"))
        self.assertNotEqual(self.schema_name, "public")

        async with self.session_factory() as session:
            current_schema = await session.scalar(select(func.current_schema()))
            table_count = await session.scalar(
                text(
                    "SELECT count(*) FROM information_schema.tables "
                    "WHERE table_schema = :schema_name"
                ),
                {"schema_name": self.schema_name},
            )

        self.assertEqual(current_schema, self.schema_name)
        self.assertEqual(table_count, 5)

    async def test_fixture_does_not_modify_public_application_tables(self):
        counts_before = await self.public_table_counts()

        user = build_user()
        role = build_role()
        organization = build_organization()
        await self.persist(user, role, organization)
        await self.persist(
            UserRole(
                user_id=user.user_id,
                role_id=role.role_id,
            ),
            OrganizationMembership(
                organization_id=organization.organization_id,
                user_id=user.user_id,
                organization_role="OWNER",
            ),
        )

        counts_after = await self.public_table_counts()
        self.assertEqual(counts_after, counts_before)

    async def test_fixture_cleanup_removes_schema(self):
        await self.persist(build_user())

        await self._cleanup_resources()

        self.assertFalse(await self.schema_exists(self.schema_name))

    async def test_fixture_cleanup_runs_after_failed_assertion(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            schema_file = Path(temp_dir) / "schema_name.txt"
            environment = os.environ.copy()
            environment["USER_ORG_CLEANUP_SCHEMA_FILE"] = str(schema_file)
            environment["PYTHONPATH"] = str(SERVER_DIR)

            result = await asyncio.to_thread(
                subprocess.run,
                [sys.executable, "-c", AUTOMATIC_CLEANUP_FAILURE_SCRIPT],
                cwd=str(SERVER_DIR),
                env=environment,
                capture_output=True,
                text=True,
                timeout=60,
            )

            self.assertEqual(
                result.returncode,
                1,
                msg="Automatic cleanup helper did not fail as expected",
            )
            self.assertIn("Ran 1 test", result.stderr)
            self.assertIn("FAILED (failures=1)", result.stderr)
            self.assertTrue(
                schema_file.exists(),
                msg="Cleanup helper did not record its schema name",
            )
            schema_name = schema_file.read_text(
                encoding="utf-8"
            ).strip()
            self.assertTrue(schema_name.startswith("user_org_it_"))
            self.assertFalse(await self.schema_exists(schema_name))

    async def test_fixture_cleanup_only_removes_its_schema(self):
        sentinel_schema = f"user_org_it_sentinel_{uuid.uuid4().hex}"
        probe_engine = create_async_engine(
            get_settings().database_url.get_secret_value(),
            poolclass=NullPool,
        )
        try:
            async with probe_engine.begin() as connection:
                await connection.execute(
                    text(f'CREATE SCHEMA "{sentinel_schema}"')
                )

            await self._cleanup_resources()

            self.assertFalse(await self.schema_exists(self.schema_name))
            self.assertTrue(await self.schema_exists(sentinel_schema))
        finally:
            try:
                async with probe_engine.begin() as connection:
                    await connection.execute(
                        text(
                            f'DROP SCHEMA IF EXISTS "{sentinel_schema}" CASCADE'
                        )
                    )
            finally:
                await probe_engine.dispose()


if __name__ == "__main__":
    unittest.main()
