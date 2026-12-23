# User and Organization Database Schema

**Design Reference:** ME-S6-01-01 / Issue #197\
**Related Parent Issue:** #196\
**Sprint:** 06\
**Status:** Approved\
**Implementation Status:** Implemented in Sprint 06\
**Version:** 1.1\
**Last Updated:** 2026-12-23\
**Prepared By:** Moses Otieno Ochieng

## 1. Purpose and Scope

This document records the approved database design for the initial User and
Organization models in M-Entry and documents the database and ORM behavior
implemented for issues #198 to #202:

- User
- System-level Role
- User-role association
- Organization
- Organization membership

The original design covered attributes, keys, relationships, constraints, indexes,
statuses, deletion behavior, role seeding, and migration safety. The approved
design decisions in Section 3 remain authoritative. Sections 5 to 9 now distinguish
that design from the implemented ORM models, tables, constraints, indexes, and
Alembic revisions. The implementation does not include authentication,
authorization, or API endpoints.

The design preserves the existing M-Entry architecture: SQLAlchemy 2.x with the
shared declarative Base, asynchronous PostgreSQL sessions, Alembic migrations,
and Pydantic Settings.

## 2. Evidence and References

| Source | Relevance |
| --- | --- |
| GitHub issue #197 | Scope, acceptance criteria and schema review requirements |
| GitHub issue #196 | Parent implementation scope and multiple-role requirement |
| GitHub issue #159 | Original user, role and organization model requirements |
| GitHub issues #198 to #202 | Planned implementation, migration, test and documentation tasks |
| `docs/resources/Project-document/M-Entry_Project_Documentation.md` | Actors, organization management, user stories, account and access requirements |
| `docs/management/records/sprints/sprint-06/ACT-SP-006-sprint-06-planning.md` | Sprint 06 scope, multiple-role requirement and acceptance criteria |
| `docs/management/records/sprints/sprint-03/ACT-SP-003-sprint-03-planning.md` | Default Attendee role, duplicate email and phone checks |
| `docs/resources/Database-diagram/Diagram 01_ User and Access Management Database.jpg` | User, role, user-role, organization and membership attributes |
| `docs/resources/Database-diagram/Diagram 02 Organization and Event Management.jpg` | Future organization/event relationships and assignment context |
| `docs/resources/Database-diagram/Diagram 08 - Database Constraints, Keys and Indexing.jpg` | UUID convention, unique constraints, indexes and deletion rules |
| `docs/resources/Database-diagram/Diagram 09 Database Design Review and Validation.jpg` | Validation against requirements, access control and architecture |
| `docs/resources/state-diagrams/SD-01_ Register Account User.jpg` | Default Attendee role and duplicate email/phone checks |
| `docs/resources/state-diagrams/SD-03_ User Account Management.jpg` | Account statuses and role administration |
| `docs/resources/state-diagrams/SD-04_ Organization Management.jpg` | Organization statuses and separation from user accounts |
| `docs/resources/state-diagrams/SD-11_ Usher Assignment Management.jpg` | Usher eligibility and event-level assignment behavior |
| `docs/resources/Classes-Diagram/M-Entry-Class-Diagrams final.md` | Class responsibilities and earlier role/ownership decisions |
| `docs/resources/Classes-Diagram/CD-01 – CORE DOMAIN CLASS DIAGRAM.jpg` | Earlier core-domain class representation |
| `server/app/db/base.py` | Shared declarative Base and constraint naming conventions |
| `server/migrations/env.py` | Alembic metadata registration and async migration configuration |
| `docs/development/environment-configuration.md` | Migration workflow, model registration and database target rules |

Approved decisions in Section 3 supersede earlier class-diagram role and
ownership details where those documents conflict with this design.

## 3. Approved Design Decisions

The following decisions are approved and must be followed by #198 to #202:

1. A user may have multiple system-level roles.
2. A user may belong to multiple organizations.
3. System-level roles are `ADMINISTRATOR`, `ORGANIZER`, `ATTENDEE` and `USHER`.
4. Organization-level roles are `OWNER` and `MANAGER`.
5. Multiple Owners are permitted per organization.
6. Ushers receive event-level access, not organization Owner or Manager
   privileges.
7. Membership statuses are `ACTIVE`, `SUSPENDED` and `REMOVED`.
8. Phone numbers are mandatory and unique.
9. Account email addresses are stored in lowercase and are unique.
10. Organization `type` and `slug` are excluded from the initial schema.
11. Rejoining an organization reactivates the existing membership record and
    preserves its original `joined_at` value.
12. The four initial system roles are seeded through an Alembic data migration
    under issue #200.
13. Ownership is represented through organization membership, without an
    `owner_user_id` column.

## 4. System Roles and Organization Roles

### 4.1 System-level roles

System-level roles are global platform roles. They are stored in `roles` and
assigned through `user_roles`.

Initial roles:

- `ADMINISTRATOR`
- `ORGANIZER`
- `ATTENDEE`
- `USHER`

A user may hold multiple system roles. Duplicate `(user, role)` assignments are
prevented at the database level.

The role catalogue is seeded data, not a hard-coded table constraint. This
allows future roles to be added without replacing the schema.

### 4.2 Organization-level roles

Organization roles describe a user's responsibility within one organization.
They are stored on `organization_members.organization_role`:

- `OWNER`
- `MANAGER`

Organization roles are not system roles and must not be stored in `roles`.
`OWNER` and `MANAGER` are not foreign keys to `roles`.

Multiple Owners are allowed per organization. No uniqueness constraint may be
placed on `(organization_id, organization_role)`.

Ownership is represented only through an `OWNER` organization membership.
There is no `owner_user_id` column.

### 4.3 Usher access

`USHER` is a system-level role. It identifies a user who may be eligible for
event-level usher assignment.

An event-level assignment grants access to a specific event. It does not grant
organization Owner or Manager privileges. The current schema does not implement
event assignments; those remain future scope.

### 4.4 Membership reactivation

A removed membership remains in the database with
`membership_status = 'REMOVED'`.

When the same user rejoins the same organization:

- reactivate the existing `organization_members` row by changing
  `membership_status` to `ACTIVE`;
- preserve the original `joined_at` value;
- do not insert a second membership row.

The unique `(organization_id, user_id)` constraint prevents duplicate membership
rows. Preserving `joined_at` requires reactivation to update the existing row as
described above.

## 5. Model Responsibilities and Schema

### 5.0 Implemented model registry

All five models inherit from the shared declarative `Base` in
`server/app/db/base.py` and are explicitly exported through
`server/app/models/__init__.py` so Alembic discovers them in `Base.metadata`.

| Model | Module | Table | Primary key | Primary-key generation |
| --- | --- | --- | --- | --- |
| `User` | `server/app/models/user.py` | `users` | `user_id` (`pk_users`) | UUID generated in Python with `uuid.uuid4` |
| `Role` | `server/app/models/role.py` | `roles` | `role_id` (`pk_roles`) | Integer autoincrement |
| `UserRole` | `server/app/models/user_role.py` | `user_roles` | `user_role_id` (`pk_user_roles`) | UUID generated in Python with `uuid.uuid4` |
| `Organization` | `server/app/models/organization.py` | `organizations` | `organization_id` (`pk_organizations`) | UUID generated in Python with `uuid.uuid4` |
| `OrganizationMembership` | `server/app/models/organization_membership.py` | `organization_members` | `membership_id` (`pk_organization_members`) | UUID generated in Python with `uuid.uuid4` |

UUID primary keys use SQLAlchemy `Uuid(as_uuid=True)`. They do not have a
database-side default; inserts through the ORM receive the Python-generated UUID.
Timestamp columns use `DateTime(timezone=True)`.

### 5.1 User

**Responsibility:** Represents an individual platform account, identity details,
authentication credential hash and account lifecycle status.

Table: `users`

| Column | Type | Constraints and notes |
| --- | --- | --- |
| `user_id` | `UUID` | Primary key |
| `first_name` | `VARCHAR(100)` | Not null |
| `last_name` | `VARCHAR(100)` | Not null |
| `email` | `VARCHAR(255)` | Not null; unique; database lowercase check |
| `phone_number` | `VARCHAR(20)` | Not null; unique; no normalization or format check |
| `password_hash` | `VARCHAR(255)` | Not null; credential hash field; hashing workflow not implemented |
| `account_status` | `VARCHAR(30)` | Not null; default `ACTIVE`; check `ACTIVE`, `SUSPENDED`, `DEACTIVATED` |
| `email_verified_at` | `TIMESTAMPTZ` | Nullable; no verification workflow implemented |
| `created_at` | `TIMESTAMPTZ` | Not null; server default `now()` |
| `updated_at` | `TIMESTAMPTZ` | Not null; server default `now()`; ORM `onupdate` only |

**Implemented behavior:** `user_id` is generated in Python as a UUID.
`account_status` has both a Python default and database server default of
`ACTIVE`. `created_at` and `updated_at` have server defaults of `now()`;
`updated_at` also uses SQLAlchemy ORM `onupdate=func.now()`. It is not maintained
by a database trigger, so updates performed outside the ORM do not trigger that
ORM-side behavior.

Email lowercase storage is enforced by the database check
`ck_users_email_lowercase` (`email = lower(email)`), and `email` has unique
constraint `uq_users_email`. No application-level model normalizer is implemented
in Sprint 06; callers must provide lowercase email values or the database check
rejects them.

Phone numbers are mandatory and unique through `uq_users_phone_number`. Phone
normalization and E.164 format validation are approved application-level
expectations but are **not implemented** in the current model, database
constraint, or application workflow. The database enforces only non-null
uniqueness on `VARCHAR(20)` values.

`email_verified_at` is retained from the database design for future
compatibility. No email-verification workflow is implemented in Sprint 06.
`phone_verified` is not included in the initial schema.

### 5.2 Role

**Responsibility:** Defines the catalogue of global system-level roles.

Table: `roles`

| Column | Type | Constraints and notes |
| --- | --- | --- |
| `role_id` | `INTEGER` | Primary key; documented UUID exception |
| `role_name` | `VARCHAR(50)` | Not null; unique |
| `description` | `TEXT` | Nullable |
| `created_at` | `TIMESTAMPTZ` | Not null; server default `now()` |

`role_id` is an integer by project database convention. All other primary keys in
this design are UUIDs. The implemented table has unique constraint
`uq_roles_role_name` on `role_name`.

The four approved roles are inserted by the role-seed migration
`9a8e0b7390e1`. Role records do not contain organization or event scope. The role
catalogue is not constrained to only those four names; future roles can be added
without changing the check constraints.

### 5.3 UserRole

**Responsibility:** Associates users with multiple system-level roles and records
when each role was assigned.

Table: `user_roles`

| Column | Type | Constraints and notes |
| --- | --- | --- |
| `user_role_id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key to `users.user_id`; not null |
| `role_id` | `INTEGER` | Foreign key to `roles.role_id`; not null |
| `assigned_at` | `TIMESTAMPTZ` | Not null; server default `now()` |

Unique constraint: `uq_user_roles_user_id_role_id` on `(user_id, role_id)`.
`assigned_at` has server default `now()`. Both foreign keys use
`ON DELETE CASCADE`, and `role_id` has non-unique index
`ix_user_roles_role_id`.

### 5.4 Organization

**Responsibility:** Represents an organization that owns events and has
organization-scoped members.

Table: `organizations`

| Column | Type | Constraints and notes |
| --- | --- | --- |
| `organization_id` | `UUID` | Primary key |
| `organization_name` | `VARCHAR(255)` | Not null |
| `description` | `TEXT` | Nullable |
| `contact_email` | `VARCHAR(255)` | Nullable; no lowercase check or unique constraint |
| `contact_phone` | `VARCHAR(20)` | Nullable; no normalization or format check |
| `status` | `VARCHAR(30)` | Not null; default `ACTIVE`; check `ACTIVE`, `SUSPENDED`, `DEACTIVATED` |
| `created_at` | `TIMESTAMPTZ` | Not null; server default `now()` |
| `updated_at` | `TIMESTAMPTZ` | Not null; server default `now()`; ORM `onupdate` only |

`organization_name` is not unique; the implemented table has no unique constraint
on that column.

`contact_email` is an organization contact field, not an account identity. The
approved design expects lowercase storage when present, but the implemented
model/database has **no** lowercase check, normalizer, or uniqueness constraint
for `contact_email`. It is nullable `VARCHAR(255)`. `contact_phone` is nullable
`VARCHAR(20)` with no implemented normalization or format check.

Organization `type` and `slug` are excluded from the implemented schema. There is
no `owner_user_id` column.

The implemented columns are `organization_id`, `organization_name`, `description`,
`contact_email`, `contact_phone`, `status`, `created_at`, and `updated_at`.
`status` has Python and database server defaults of `ACTIVE` and check constraint
`ck_organizations_status`. `created_at` and `updated_at` have server defaults of
`now()`; `updated_at` has SQLAlchemy ORM `onupdate=func.now()` and no database
trigger.

### 5.5 OrganizationMembership

**Responsibility:** Associates a user with an organization, records the user's
organization role and status, and preserves the original join date across
reactivation.

Table: `organization_members`

| Column | Type | Constraints and notes |
| --- | --- | --- |
| `membership_id` | `UUID` | Primary key |
| `organization_id` | `UUID` | Foreign key to `organizations.organization_id`; not null |
| `user_id` | `UUID` | Foreign key to `users.user_id`; not null |
| `organization_role` | `VARCHAR(20)` | Not null; check `OWNER`, `MANAGER` |
| `membership_status` | `VARCHAR(30)` | Not null; default `ACTIVE`; check `ACTIVE`, `SUSPENDED`, `REMOVED` |
| `joined_at` | `TIMESTAMPTZ` | Not null; preserved on reactivation |

Unique constraint: `uq_organization_members_organization_id_user_id` on
`(organization_id, user_id)`. `organization_role` is required with no default and
is checked by `ck_organization_members_organization_role`.
`membership_status` has Python and database server defaults of `ACTIVE` and check
constraint `ck_organization_members_membership_status`. `joined_at` has server
default `now()`. Both foreign keys use `ON DELETE CASCADE`; `user_id` has
non-unique index `ix_organization_members_user_id`.

There is no `is_active` boolean. `membership_status` is authoritative.

There is no `owner_user_id`. An Owner is a membership whose
`organization_role` is `OWNER`. The unique constraint is on
`(organization_id, user_id)`, not on organization role, so multiple `OWNER`
memberships are allowed in one organization and one user may belong to multiple
organizations.

The implemented `OrganizationMembership.reactivate(organization_role=None)`
method sets `membership_status` to `ACTIVE` and, when supplied, changes
`organization_role` on the existing row. It preserves the row's original
`joined_at` value and does not insert a new membership row. The same database
checks apply when the updated row is flushed.

## 6. Relationships and Cardinalities

| Relationship | Cardinality | Notes |
| --- | --- | --- |
| User to Role | Many-to-many through `user_roles` | A user may have multiple roles; a role may belong to multiple users |
| User to Organization | Many-to-many through `organization_members` | A user may belong to multiple organizations; an organization may have multiple members |
| UserRole to User | Many-to-one | Each role assignment belongs to one user |
| UserRole to Role | Many-to-one | Each assignment grants one system role |
| OrganizationMembership to User | Many-to-one | Each membership belongs to one user |
| OrganizationMembership to Organization | Many-to-one | Each membership belongs to one organization |

The ORM implements these relationships through `User.role_assignments`,
`Role.user_assignments`, `UserRole.user`, `UserRole.role`,
`User.organization_memberships`, `Organization.memberships`,
`OrganizationMembership.organization`, and `OrganizationMembership.user`.
Collection relationships use `cascade="all, delete-orphan"` and
`passive_deletes=True`; database foreign keys use `ON DELETE CASCADE`.

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : "assigned"
    ROLES ||--o{ USER_ROLES : "grants"
    USERS ||--o{ ORGANIZATION_MEMBERS : "joins"
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : "has"

    USERS {
        uuid user_id PK
        string first_name
        string last_name
        string email
        string phone_number
        string password_hash
        string account_status
        timestamptz email_verified_at
        timestamptz created_at
        timestamptz updated_at
    }

    ROLES {
        int role_id PK
        string role_name
        string description
        timestamptz created_at
    }

    USER_ROLES {
        uuid user_role_id PK
        uuid user_id FK
        int role_id FK
        timestamptz assigned_at
    }

    ORGANIZATIONS {
        uuid organization_id PK
        string organization_name
        string description
        string contact_email
        string contact_phone
        string status
        timestamptz created_at
        timestamptz updated_at
    }

    ORGANIZATION_MEMBERS {
        uuid membership_id PK
        uuid organization_id FK
        uuid user_id FK
        string organization_role
        string membership_status
        timestamptz joined_at
    }
```

## 7. Constraints and Indexes

### 7.1 Unique constraints

| Implemented constraint | Columns | Purpose |
| --- | --- | --- |
| `uq_users_email` | `users.email` | Unique account email |
| `uq_users_phone_number` | `users.phone_number` | Unique mandatory phone number |
| `uq_roles_role_name` | `roles.role_name` | Unique role catalogue name |
| `uq_user_roles_user_id_role_id` | `user_roles (user_id, role_id)` | Prevent duplicate role assignment |
| `uq_organization_members_organization_id_user_id` | `organization_members (organization_id, user_id)` | Prevent duplicate membership |

The unique constraints are backed by unique indexes in PostgreSQL. Do not add a
unique constraint on `organization_name`, organization `contact_email`, or
`(organization_id, organization_role)`. Multiple Owners are allowed and the
other fields have no approved uniqueness rule.

### 7.2 Check constraints

| Implemented constraint | Table and check |
| --- | --- |
| `ck_users_account_status` | `users.account_status IN ('ACTIVE', 'SUSPENDED', 'DEACTIVATED')` |
| `ck_users_email_lowercase` | `users.email = lower(users.email)` |
| `ck_organizations_status` | `organizations.status IN ('ACTIVE', 'SUSPENDED', 'DEACTIVATED')` |
| `ck_organization_members_organization_role` | `organization_members.organization_role IN ('OWNER', 'MANAGER')` |
| `ck_organization_members_membership_status` | `organization_members.membership_status IN ('ACTIVE', 'SUSPENDED', 'REMOVED')` |

Check constraints are explicitly named because the shared naming convention in
`server/app/db/base.py` uses `ck_%(table_name)s_%(constraint_name)s`. There is no
implemented check constraint for phone format, organization contact email
lowercase storage, organization contact phone normalization, or restricting
`roles.role_name` to the four seeded names.

### 7.3 Indexes

| Implemented index or constraint-backed index | Columns / purpose |
| --- | --- |
| `uq_users_email` | Unique account email lookup and duplicate prevention |
| `uq_users_phone_number` | Unique phone lookup and duplicate prevention |
| `uq_roles_role_name` | Unique role catalogue lookup |
| `uq_user_roles_user_id_role_id` | Duplicate role-assignment prevention; also covers `user_id` lookups |
| `ix_user_roles_role_id` | Non-unique reverse lookup of users by role |
| `uq_organization_members_organization_id_user_id` | Duplicate membership prevention; also covers `organization_id` lookups |
| `ix_organization_members_user_id` | Non-unique user-centric membership lookup |

No additional indexes are implemented.

### 7.4 Foreign-key deletion behavior

| Implemented foreign-key constraint | Foreign key | On delete |
| --- | --- | --- |
| `fk_user_roles_user_id_users` | `user_roles.user_id` → `users.user_id` | `CASCADE` |
| `fk_user_roles_role_id_roles` | `user_roles.role_id` → `roles.role_id` | `CASCADE` |
| `fk_organization_members_user_id_users` | `organization_members.user_id` → `users.user_id` | `CASCADE` |
| `fk_organization_members_organization_id_organizations` | `organization_members.organization_id` → `organizations.organization_id` | `CASCADE` |

These are association rows and have no meaning without their parent records.
The cascades apply when a parent row is hard-deleted. Normal business removal of
a membership uses `membership_status = 'REMOVED'` and does not delete the row.

Future event, order, payment and audit tables must use restrictive deletion
rules where historical records must be preserved.

## 8. Data Normalization and Status Values

### 8.1 Email

- Account emails are mandatory, unique through `uq_users_email`, and required by
  `ck_users_email_lowercase` to equal `lower(email)`.
- No application-level normalization workflow is implemented in Sprint 06.
  Callers must store lowercase values; PostgreSQL rejects mixed-case account
  emails through the check constraint.
- Organization `contact_email` is nullable and has no lowercase constraint or
  uniqueness constraint. Lowercase storage when present remains an approved
  application-level expectation, not database-enforced behavior.

### 8.2 Phone

- User phone numbers are mandatory and unique through `uq_users_phone_number`.
- Phone normalization and E.164 validation are not implemented in the model,
  database, or current application workflow. The column stores `VARCHAR(20)`.
- Organization `contact_phone` is nullable and has no implemented normalization
  or format constraint.

### 8.3 Statuses

- User account statuses: `ACTIVE`, `SUSPENDED`, `DEACTIVATED`, checked by
  `ck_users_account_status`.
- Organization statuses: `ACTIVE`, `SUSPENDED`, `DEACTIVATED`, checked by
  `ck_organizations_status`.
- Organization membership statuses: `ACTIVE`, `SUSPENDED`, `REMOVED`, checked by
  `ck_organization_members_membership_status`.
- Organization roles: `OWNER`, `MANAGER`, checked by
  `ck_organization_members_organization_role`.
- System roles: catalogued and seeded as `ADMINISTRATOR`, `ORGANIZER`, `ATTENDEE`,
  and `USHER`; the table does not constrain future role names.

Status transitions and authorization decisions are application behavior and are
outside this schema implementation.

## 9. Alembic Migration History and Safety

The implemented Alembic revision chain is linear:

```text
<base> -> f9b0b7e24790 -> 82fa28a30bcf -> 9a8e0b7390e1 (head)
```

| Revision | File | Purpose |
| --- | --- | --- |
| `f9b0b7e24790` | `f9b0b7e24790_initial_schema_baseline.py` | Empty initial baseline (`down_revision = None`) |
| `82fa28a30bcf` | `82fa28a30bcf_create_user_and_organization_tables.py` | Creates the five application tables, constraints, and indexes |
| `9a8e0b7390e1` | `9a8e0b7390e1_seed_system_roles.py` | Seeds the four initial system roles |

### 9.1 Baseline revision

The baseline revision `f9b0b7e24790` is intentionally empty: `down_revision` is
`None`, and both `upgrade()` and `downgrade()` contain only `pass`. It
establishes Alembic history and the `public.alembic_version` table without
creating application tables.

### 9.2 Schema migration

Revision `82fa28a30bcf` creates the five implemented tables in dependency order
and includes:

- primary keys, foreign keys, unique constraints, check constraints, and indexes;
- cascade behavior for the association foreign keys;
- UUID columns and timezone-aware timestamp columns;
- database server defaults for status columns and timestamps. Python-facing
  defaults such as `default="ACTIVE"` and `default=uuid.uuid4` are declared on
  the ORM mappings, not in this migration.

Its `downgrade()` requires an online database connection. Before dropping
anything, it rejects the downgrade if any of the five application tables contains
data and reports the populated table names. If all five tables are empty, it
drops the two explicit indexes and the tables in reverse dependency order.

### 9.3 Role seed migration

Revision `9a8e0b7390e1` seeds the following `roles` rows by `role_name`, never by
hard-coded `role_id`, with `description` left null and `created_at = now()`:

```text
ADMINISTRATOR
ORGANIZER
ATTENDEE
USHER
```

The upgrade requires an online database connection. It queries for all four
canonical names and refuses to proceed if any already exist; it does not silently
skip or overwrite them. No database constraint restricts the role catalogue to
those four names, so additional roles can be added later.

### 9.4 Guarded downgrade behavior

Both role-seed functions require an online connection.

**Role seed downgrade:** Before deleting anything, the downgrade checks whether
any `user_roles` rows reference the four canonical role names. If references
exist, it aborts and reports the referenced role names rather than silently
deleting assignments through `ON DELETE CASCADE`. If no references exist, it
deletes only the four canonical seeded role rows. Other role records, including
roles added after the seed, are preserved.

**Schema downgrade:** As described in Section 9.2, the schema downgrade requires
an online connection and refuses if any application table contains data. A full
downgrade therefore runs the seed downgrade before the schema downgrade, and the
schema tables are dropped only when empty.

Alembic's migration environment loads `Base.metadata` from
`server/migrations/env.py` with `compare_type=True`,
`compare_server_default=False`, and `include_schemas=False`. Server-side defaults
therefore require manual review during autogeneration.

### 9.5 SQLAlchemy and Alembic compatibility

- All five models inherit from the shared `Base` in `server/app/db/base.py`.
- Models are imported through `server/app/models/__init__.py` so Alembic sees
  them in `Base.metadata`.
- Model imports remain isolated from application configuration and engine
  construction, as required by the existing tests.
- Models use SQLAlchemy 2.x `Mapped` and `mapped_column` conventions.
- UUID columns use `Uuid(as_uuid=True)` with Python `uuid.uuid4` defaults for
  model primary keys; timestamp columns use `DateTime(timezone=True)`.
- Composite unique constraints and check constraints are explicitly named because
  the shared naming convention requires explicit names for those constraints.
- Do not modify the empty baseline revision or unrelated migration history when
  adding future revisions.

## 10. Implementation Sequence

| Issue | Work |
| --- | --- |
| #198 | Implement `User`, `Role` and `UserRole`, including relationships and constraints |
| #199 | Implement `Organization` and `OrganizationMembership`, including organization roles, membership statuses and reactivation behavior |
| #200 | Generate and review the schema migration, then add the guarded system-role seed migration |
| #201 | Add PostgreSQL integration tests for relationships, uniqueness, foreign keys, statuses and role seeds |
| #202 | Document the implemented models, constraints and migration workflow |

## 11. Out of Scope

The original design excluded ORM model implementation and Alembic migration
implementation; those are now implemented under issues #198 to #201 and
documented above. The following remain outside the Sprint 06 implementation:

- Password hashing
- Authentication and JWT handling
- Authorization and permission evaluation
- User registration and login endpoints
- Organization management endpoints
- Event-level assignments and usher permissions
- Event, ticket, order, payment and audit models

## 12. Superseded Documentation

The approved decisions in this document supersede the following earlier details:

- The class review's single `platformRole` of `user`/`admin` is replaced by the
  approved multiple system-role model.
- The CD-01 class image's `fullName`, `phoneVerified`, `slug`,
  `OrganizationRole(OWNER/ADMIN/MEMBER)` and `StaffRole(USHER/COORDINATOR)` are
  not part of this schema.
- The earlier `Organization.ownerUserId` and `Organization.type` are excluded.
- Database Diagram 01's title-case role names are replaced by the approved
  uppercase role names.
- Database Diagram 01's membership table is extended with the approved
  `organization_role` and `membership_status` values.

These documents remain useful evidence for the original requirements and
database conventions. This document is authoritative for the Sprint 06 models.

## Document Control

| Field | Description |
| --- | --- |
| Document Title | User and Organization Database Schema |
| Design Reference | ME-S6-01-01 / Issue #197 |
| Related Parent | Issue #196 |
| Sprint | 06 |
| Version | 1.1 |
| Status | Approved |
| Implementation Status | Implemented in Sprint 06 |
| Prepared By | Moses Otieno Ochieng |
| Last Updated | 2026-12-23 |

**End of Document**
