# Sprint Planning Document – Sprint 05

**Document Code:** ACT-SP-005  
**Project:** M-Entry (Mobile Entry)  
**Sprint:** Sprint 05  
**Sprint Start Date:** [2026-12-14]  
**Sprint End Date:** [2026-12-18]  
**Scrum Master:** Moses Otieno Ochieng  
**Development Team:** Moses Otieno Ochieng  
**Project Reviewer/Instructor:** Cristian Camilo  
**Repository:** https://github.com/moses-25/M-Entry  
**GitHub Project:** https://github.com/users/moses-25/projects/2
**Primary Backlog Item:** Issue #158 – SQLAlchemy Models and Database Migrations  
**Document Status:** Draft – Pending Sprint Planning Approval

---

## 1. Sprint Goal

The goal of Sprint 05 is to establish a reliable and maintainable database schema management foundation for the M-Entry backend by integrating SQLAlchemy ORM and Alembic.

The sprint will focus on organizing database models, establishing a shared declarative base, configuring model metadata, integrating Alembic with the existing asynchronous PostgreSQL architecture, and implementing an initial database migration.

By the end of the sprint, the backend should have a reproducible and version-controlled database schema management workflow that supports future development of M-Entry's application data models.

## 2. Selected Product Backlog Items

### 2.1 Primary Product Backlog Item

| Field              | Description                                                             |
| ------------------ | ----------------------------------------------------------------------- |
| Issue ID           | #158                                                                    |
| Issue Reference    | ME-S3-04                                                                |
| Title              | SQLAlchemy Models and Database Migrations                               |
| Priority           | To be confirmed                                                         |
| Original Milestone | Sprint 3                                                                |
| Sprint Allocation  | Sprint 5 planning                                                       |
| Status on GitHub   | Closed                                                                  |
| Objective          | Establish SQLAlchemy ORM and Alembic database migration infrastructure. |

**Expected Outcome:**

A configured ORM and database migration foundation that allows M-Entry to define database structures through Python models, generate migration scripts, apply schema changes and reverse migrations when necessary.

### 2.2 Planned Work Breakdown

The primary backlog item will be decomposed into smaller, independently verifiable sub-issues during backlog refinement.

The proposed work areas are:

1. Establish the SQLAlchemy declarative base and model organization.
2. Configure centralized ORM metadata and model registration.
3. Integrate Alembic with the existing asynchronous database configuration.
4. Configure secure database settings and migration autogeneration.
5. Create and apply the initial database migration.
6. Verify migration upgrades and downgrades.
7. Document the database migration workflow.

**Note:** These are proposed work areas, not yet-created GitHub issues. Final issue IDs, descriptions, priorities and dependencies will be established before sprint execution.

## 3. Planned Activities

The following activities are planned to achieve the sprint goal.

### 3.1 SQLAlchemy ORM Foundation

- Establish a dedicated module for database models.
- Configure a shared SQLAlchemy declarative base.
- Define centralized model metadata.
- Establish consistent model naming and organization conventions.
- Ensure models inherit from the shared declarative base.

### 3.2 Alembic Configuration

- Integrate Alembic into the existing backend project.
- Initialize the Alembic migration environment.
- Configure asynchronous migration execution using SQLAlchemy and asyncpg.
- Configure Alembic to retrieve database settings from the application's existing configuration system.
- Ensure database credentials are not hardcoded or exposed.

### 3.3 Model Registration and Autogeneration

- Configure Alembic to access the shared SQLAlchemy metadata.
- Ensure registered models are discoverable by Alembic.
- Configure migration autogeneration.
- Verify that Alembic detects changes in registered model metadata.
- Review generated migration scripts before applying them.

### 3.4 Initial Database Migration

- Generate an initial migration representing the foundational database schema.
- Review the generated migration for correctness.
- Apply the migration to the development PostgreSQL database.
- Verify that the migration is recorded in Alembic's version history.
- Verify that migration files are tracked in Git.

### 3.5 Migration Reversibility

- Verify migration upgrade operations.
- Verify migration downgrade operations.
- Confirm that the database schema returns to its expected state after rollback.
- Verify that the migration can be reapplied successfully.

### 3.6 Documentation

- Document the ORM model organization.
- Document the Alembic configuration.
- Explain how to generate migration scripts.
- Explain how to review and apply migrations.
- Document upgrade and downgrade commands.
- Explain how developers reproduce the database schema in their development environments.

## 4. Acceptance Criteria

Sprint 05 will be considered successful when the following conditions are satisfied:

1. SQLAlchemy ORM is properly integrated into the backend.
2. A shared declarative base is available for application models.
3. Model metadata is centrally accessible.
4. Alembic is configured to work with the existing asynchronous SQLAlchemy architecture.
5. Alembic securely obtains the application's database configuration.
6. Alembic successfully discovers registered SQLAlchemy models.
7. Migration autogeneration detects supported changes to registered model metadata.
8. An initial migration is generated and reviewed.
9. The initial migration is successfully applied to the development PostgreSQL database.
10. Migration history is maintained in the Git repository.
11. Upgrade and downgrade operations are successfully verified.
12. The migration workflow is documented and reproducible.

## 5. Definition of Done

A task under Sprint 05 will only be considered complete when the applicable requirements below are satisfied.

### 5.1 Implementation

- Implementation follows the existing M-Entry backend architecture.
- Changes are limited to the scope of the assigned issue.
- Existing database engine and session management functionality remains intact.
- No unnecessary duplication of database configuration is introduced.

### 5.2 Testing and Verification

- Relevant automated tests pass.
- Database-related operations are verified against the development PostgreSQL environment where applicable.
- Migration upgrade and downgrade operations are verified.
- No existing tests are weakened or removed to accommodate new implementation.

### 5.3 Documentation

- Relevant technical documentation is updated.
- Migration commands and their expected outcomes are documented.
- Configuration requirements are accurately described.

### 5.4 Version Control

- Changes are committed using the established Git commit message convention.
- Work is performed on the appropriate issue-specific feature branch.
- No unrelated changes are included in commits.
- Changes are pushed to the remote repository when ready for review.

### 5.5 Review

- Implementation is reviewed before an issue is marked complete.
- Actual test and verification results are recorded.
- Remaining limitations are documented rather than presented as completed functionality.

## 6. Sprint Execution Sequence

The planned implementation sequence will follow the dependencies between ORM configuration, migration configuration and schema management.

| Sequence | Activity                                                       | Dependency                  |
| -------: | -------------------------------------------------------------- | --------------------------- |
|        1 | Establish declarative base and model structure                 | Existing backend foundation |
|        2 | Configure centralized model metadata and registration          | Activity 1                  |
|        3 | Integrate Alembic                                              | Activities 1–2              |
|        4 | Configure asynchronous migration execution and secure settings | Activity 3                  |
|        5 | Configure model discovery and autogeneration                   | Activities 2–4              |
|        6 | Generate and review initial migration                          | Activity 5                  |
|        7 | Apply migration and verify upgrade/downgrade                   | Activity 6                  |
|        8 | Complete migration documentation and verification              | Activities 1–7              |

The sequence represents the expected implementation order. Adjustments may be made where technical dependencies or findings require them.

## 7. Dependencies and Constraints

### 7.1 Technical Dependencies

Sprint 05 builds on the previously established backend foundation:

- FastAPI backend project structure.
- Pydantic Settings configuration.
- PostgreSQL database configuration.
- SQLAlchemy asynchronous engine.
- SQLAlchemy asynchronous session factory.
- FastAPI database session dependency.
- Database connectivity verification.

### 7.2 Technology Requirements

| Component          | Technology              |
| ------------------ | ----------------------- |
| Backend framework  | FastAPI                 |
| ORM                | SQLAlchemy 2.x          |
| Database           | PostgreSQL              |
| Database driver    | asyncpg                 |
| Migration tool     | Alembic                 |
| Configuration      | Pydantic Settings       |
| Database execution | Asynchronous SQLAlchemy |
| Version control    | Git and GitHub          |

### 7.3 Constraints

- The existing asynchronous database architecture must be preserved.
- Alembic must use the same database configuration as the application.
- Database credentials must remain outside version-controlled source files.
- Autogenerated migration scripts must be reviewed before execution.
- The development database must be available when performing actual migration verification.
- Migration history must be maintained in Git.
- Supabase and local Docker configurations must be considered when designing the migration configuration.

## 8. Risks and Mitigation Strategies

| Risk                                           | Potential Impact                                                          | Mitigation Strategy                                                                 |
| ---------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Alembic cannot discover registered models      | Autogenerated migrations may be incomplete                                | Centralize model registration and verify metadata discovery.                        |
| Incorrect asynchronous migration configuration | Migration commands may fail against PostgreSQL                            | Follow Alembic's asynchronous migration pattern and test actual database execution. |
| Database configuration duplication             | Application and migration tools may connect to different databases        | Reuse the existing application configuration.                                       |
| Incorrect autogenerated migrations             | Database schema may differ from intended models                           | Review every generated migration before applying it.                                |
| Downgrade operations fail                      | Database schema may not return to its previous state                      | Test upgrade and downgrade operations against a controlled development database.    |
| Accidental database schema changes             | Existing development data may be affected                                 | Verify migration targets and review migration operations before execution.          |
| Environment-specific migration failures        | Migrations may behave differently between local and Supabase environments | Document supported configurations and verify each intended target separately.       |

## 9. Scope Exclusions

The following activities are outside the scope of Sprint 05:

- Implementing complete User and Organization models.
- Implementing authentication and authorization functionality.
- Developing complete Event, Ticket, Order and Payment models.
- Implementing business-specific database relationships.
- Implementing database seeding.
- Implementing production data management.
- Building application business logic that depends on the future domain models.
- Implementing advanced database administration and monitoring functionality.

These activities may be considered in subsequent sprints once the foundational ORM and migration infrastructure is established.

## 10. Sprint Planning Summary

Sprint 05 focuses on establishing the database schema management foundation for M-Entry.

The sprint will build upon the existing FastAPI, PostgreSQL and SQLAlchemy asynchronous database infrastructure.

The expected deliverable is a working SQLAlchemy ORM and Alembic integration that enables developers to define database models, generate migration scripts, apply schema changes, reverse migrations and reproduce the database schema through version-controlled migration history.

The sprint will prioritize maintainability, configuration consistency, migration safety, testability and documentation.

The work will be tracked through smaller GitHub sub-issues created from the primary backlog item during backlog refinement.

**Expected Sprint Outcome:**

A reliable and documented database schema management foundation ready to support the implementation of M-Entry's actual application data models in subsequent development tasks.

## 11. Approval and Document Control

### 11.1 Planning Responsibility

| Role                        | Responsible Person   |
| --------------------------- | -------------------- |
| Scrum Master                | Moses Otieno Ochieng |
| Developer                   | Moses Otieno Ochieng |
| Project Reviewer/Instructor | Cristian Camilo      |

### 11.3 Document Control

| Version | Date         | Description                         | Author               |
| ------- | ------------ | ----------------------------------- | -------------------- |
| 1.0     | [2026-12-14] | Initial Sprint 05 planning document | Moses Otieno Ochieng |

**Document Code:** ACT-SP-005  
**Project:** M-Entry (Mobile Entry)  
**Repository:** https://github.com/moses-25/M-Entry
