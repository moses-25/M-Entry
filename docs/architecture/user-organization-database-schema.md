# User and Organization Database Schema

**Design Reference:** ME-S6-01-01 / Issue #197\
**Related Parent Issue:** #196\
**Sprint:** 06\
**Status:** Approved\
**Version:** 1.0\
**Last Updated:** 2026-12-19\
**Prepared By:** Moses Otieno Ochieng

## 1. Purpose and Scope

This document records the approved database design for the initial User and
Organization models in M-Entry. It is the design source for issues #198 to #202:

- User
- System-level Role
- User-role association
- Organization
- Organization membership

The design covers attributes, keys, relationships, constraints, indexes,
statuses, deletion behavior, role seeding, and migration safety. It does not
implement ORM models, migrations, authentication, authorization, or API
endpoints.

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

### 5.1 User

**Responsibility:** Represents an individual platform account, identity details,
authentication credential hash and account lifecycle status.

Table: `users`

| Column | Type | Constraints and notes |
| --- | --- | --- |
| `user_id` | `UUID` | Primary key |
| `first_name` | `VARCHAR(100)` | Not null |
| `last_name` | `VARCHAR(100)` | Not null |
| `email` | `VARCHAR(255)` | Not null; lowercase; unique |
| `phone_number` | `VARCHAR(20)` | Not null; normalized; unique |
| `password_hash` | `VARCHAR(255)` | Not null; passwords are never stored as plaintext |
| `account_status` | `VARCHAR(30)` | Not null; default `ACTIVE`; check `ACTIVE`, `SUSPENDED`, `DEACTIVATED` |
| `email_verified_at` | `TIMESTAMPTZ` | Nullable |
| `created_at` | `TIMESTAMPTZ` | Not null |
| `updated_at` | `TIMESTAMPTZ` | Not null; updated on modification |

Email is normalized to lowercase before storage and uniqueness checks. A
database check such as `email = lower(email)` is recommended to enforce the
approved storage rule.

Phone numbers are normalized before storage and uniqueness checks. E.164 is the
recommended canonical format unless a different project-wide format is approved
before implementation.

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
| `created_at` | `TIMESTAMPTZ` | Not null |

`role_id` is an integer by project database convention. All other primary keys in
this design are UUIDs.

The four approved roles are inserted by the issue #200 data migration. Role
records must not contain organization or event scope.

### 5.3 UserRole

**Responsibility:** Associates users with multiple system-level roles and records
when each role was assigned.

Table: `user_roles`

| Column | Type | Constraints and notes |
| --- | --- | --- |
| `user_role_id` | `UUID` | Primary key |
| `user_id` | `UUID` | Foreign key to `users.user_id`; not null |
| `role_id` | `INTEGER` | Foreign key to `roles.role_id`; not null |
| `assigned_at` | `TIMESTAMPTZ` | Not null; default current timestamp |

Unique constraint: `(user_id, role_id)`.

### 5.4 Organization

**Responsibility:** Represents an organization that owns events and has
organization-scoped members.

Table: `organizations`

| Column | Type | Constraints and notes |
| --- | --- | --- |
| `organization_id` | `UUID` | Primary key |
| `organization_name` | `VARCHAR(255)` | Not null |
| `description` | `TEXT` | Nullable |
| `contact_email` | `VARCHAR(255)` | Nullable; lowercase when present |
| `contact_phone` | `VARCHAR(20)` | Nullable; normalized when present |
| `status` | `VARCHAR(30)` | Not null; default `ACTIVE`; check `ACTIVE`, `SUSPENDED`, `DEACTIVATED` |
| `created_at` | `TIMESTAMPTZ` | Not null |
| `updated_at` | `TIMESTAMPTZ` | Not null; updated on modification |

`organization_name` is not unique unless a separate requirement is approved.

`contact_email` is an organization contact field, not an account identity. It is
stored lowercase when present but is not subject to the account-email uniqueness
rule.

Organization `type` and `slug` are excluded from the initial schema.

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

Unique constraint: `(organization_id, user_id)`.

There is no `is_active` boolean. `membership_status` is authoritative.

There is no `owner_user_id`. An Owner is a membership whose
`organization_role` is `OWNER`.

## 6. Relationships and Cardinalities

| Relationship | Cardinality | Notes |
| --- | --- | --- |
| User to Role | Many-to-many through `user_roles` | A user may have multiple roles; a role may belong to multiple users |
| User to Organization | Many-to-many through `organization_members` | A user may belong to multiple organizations; an organization may have multiple members |
| UserRole to User | Many-to-one | Each role assignment belongs to one user |
| UserRole to Role | Many-to-one | Each assignment grants one system role |
| OrganizationMembership to User | Many-to-one | Each membership belongs to one user |
| OrganizationMembership to Organization | Many-to-one | Each membership belongs to one organization |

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

| Constraint | Purpose |
| --- | --- |
| `users.email` | Unique account email |
| `users.phone_number` | Unique mandatory phone number |
| `roles.role_name` | Unique role catalogue name |
| `user_roles (user_id, role_id)` | Prevent duplicate role assignment |
| `organization_members (organization_id, user_id)` | Prevent duplicate membership |

Do not add a unique constraint on `organization_name`, organization
`contact_email`, or `(organization_id, organization_role)`. Multiple Owners are
allowed and the other fields have no approved uniqueness rule.

### 7.2 Check constraints

| Constraint | Valid values |
| --- | --- |
| `users.account_status` | `ACTIVE`, `SUSPENDED`, `DEACTIVATED` |
| `users.email` lowercase rule | `email = lower(email)` recommended |
| `organizations.status` | `ACTIVE`, `SUSPENDED`, `DEACTIVATED` |
| `organization_members.organization_role` | `OWNER`, `MANAGER` |
| `organization_members.membership_status` | `ACTIVE`, `SUSPENDED`, `REMOVED` |

Check constraints must be explicitly named because the shared naming convention
uses `ck_%(table_name)s_%(constraint_name)s` in `server/app/db/base.py`.

### 7.3 Indexes

| Index | Purpose |
| --- | --- |
| Unique index on `users.email` | Account identity lookup and duplicate prevention |
| Unique index on `users.phone_number` | Phone lookup and duplicate prevention |
| Unique index on `roles.role_name` | Role catalogue lookup |
| Unique index on `user_roles (user_id, role_id)` | Duplicate prevention; also covers `user_id` lookups |
| Index on `user_roles.role_id` | Reverse lookup of users by role |
| Unique index on `organization_members (organization_id, user_id)` | Duplicate prevention; also covers `organization_id` lookups |
| Index on `organization_members.user_id` | User-centric membership lookup |

No additional indexes are required by the approved design.

### 7.4 Foreign-key deletion behavior

| Foreign key | Behavior |
| --- | --- |
| `user_roles.user_id` | `ON DELETE CASCADE` |
| `user_roles.role_id` | `ON DELETE CASCADE` |
| `organization_members.user_id` | `ON DELETE CASCADE` |
| `organization_members.organization_id` | `ON DELETE CASCADE` |

The cascade behavior follows the approved database design in Diagram 08. These
are association rows and have no meaning without their parent records.

Normal business removal of a membership uses `membership_status = 'REMOVED'`
and does not delete the row. Cascades apply only to actual hard deletion of a
parent record.

Future event, order, payment and audit tables must use restrictive deletion
rules where historical records must be preserved.

## 8. Data Normalization and Status Values

### 8.1 Email

- Account emails are mandatory, stored lowercase and unique.
- The application must normalize email values before persistence.
- A database check should enforce lowercase storage for `users.email`.
- Organization contact email is stored lowercase when present but is not an
  account identity and is not unique.

### 8.2 Phone

- Phone numbers are mandatory for users and unique.
- Phone numbers must be normalized before persistence and uniqueness checks.
- E.164 is the recommended canonical format.
- Organization contact phone numbers are normalized when present.

### 8.3 Statuses

- User account statuses: `ACTIVE`, `SUSPENDED`, `DEACTIVATED`.
- Organization statuses: `ACTIVE`, `SUSPENDED`, `DEACTIVATED`.
- Organization membership statuses: `ACTIVE`, `SUSPENDED`, `REMOVED`.
- Organization roles: `OWNER`, `MANAGER`.
- System roles: `ADMINISTRATOR`, `ORGANIZER`, `ATTENDEE`, `USHER`.

Status transitions and authorization decisions are application behavior and are
outside this schema design.

## 9. Alembic Migration Plan and Safety

### 9.1 Schema migration

Issue #200 must create the five tables after the existing empty baseline revision
`f9b0b7e24790`.

The schema migration must include:

- primary keys and foreign keys;
- unique constraints;
- check constraints;
- indexes;
- cascade behavior;
- UUID and timestamp column types.

The generated migration must be reviewed manually. The existing Alembic
environment uses `compare_type=True` and `compare_server_default=False` in
`server/migrations/env.py`, so server-side defaults require explicit review.

### 9.2 Role seed migration

The four system roles are seeded through an Alembic data migration under issue
#200.

Recommended seed values:

```text
ADMINISTRATOR
ORGANIZER
ATTENDEE
USHER
```

Seeding rules:

- insert by `role_name`, not by hard-coded `role_id`;
- use `created_at = now()`;
- leave `description` null unless descriptions are separately approved;
- before inserting, fail the upgrade if any of the four canonical role names
  (`ADMINISTRATOR`, `ORGANIZER`, `ATTENDEE`, `USHER`) already exist; do not use
  `ON CONFLICT DO NOTHING` or silently skip existing rows;
- do not add a database constraint that prevents future roles.

The precondition establishes migration ownership: every canonical role row
present after a successful upgrade was inserted by this migration, so the
downgrade can safely target only those four rows.

A separate data revision is recommended after the schema revision. If #200 uses
one revision, perform the seed at the end of `upgrade()` and implement the same
guarded behavior in `downgrade()`.

### 9.3 Downgrade safety

Two safety rules apply to the role seed migration.

**Rule 1: Do not delete role assignments through an unsafe downgrade.**

Before deleting seeded roles, check whether any `user_roles` rows reference them.
If references exist, abort the downgrade with a clear error. Do not rely on the
`ON DELETE CASCADE` behavior to remove user-role assignments silently.

**Rule 2: Delete only the four migration-inserted role rows.**

The upgrade precondition guarantees that the four canonical role rows were
inserted by this migration. After Rule 1 confirms that no `user_roles` rows
reference them, delete only those four migration-inserted rows. Do not delete
other role records, including roles added after the initial seed.

On a full downgrade, run the data-seed downgrade before the schema downgrade.
Then drop the tables in reverse dependency order.

### 9.4 SQLAlchemy and Alembic compatibility

- All models must inherit from the shared `Base` in `server/app/db/base.py`.
- Models must be imported through `server/app/models/__init__.py` so Alembic sees
  them in `Base.metadata`.
- Keep model imports isolated from application configuration and engine
  construction, as required by the existing tests.
- Use SQLAlchemy 2.x `Mapped` and `mapped_column` conventions.
- Use `Uuid(as_uuid=True)` for UUID columns and `DateTime(timezone=True)` for
  timestamp columns.
- Explicitly name composite unique constraints because the existing `uq_`
  naming convention includes only the first column.
- Explicitly name check constraints because the existing `ck_` convention
  requires a constraint name.
- Do not modify the existing baseline migration or unrelated migration history.

## 10. Implementation Sequence

| Issue | Work |
| --- | --- |
| #198 | Implement `User`, `Role` and `UserRole`, including relationships and constraints |
| #199 | Implement `Organization` and `OrganizationMembership`, including organization roles, membership statuses and reactivation behavior |
| #200 | Generate and review the schema migration, then add the guarded system-role seed migration |
| #201 | Add PostgreSQL integration tests for relationships, uniqueness, foreign keys, statuses and role seeds |
| #202 | Document the implemented models, constraints and migration workflow |

## 11. Out of Scope

- ORM model implementation
- Alembic migration implementation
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
| Version | 1.0 |
| Status | Approved |
| Prepared By | Moses Otieno Ochieng |
| Last Updated | 2026-12-19 |

**End of Document**
