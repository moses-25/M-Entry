# Sprint Planning Meeting Minutes – Sprint 06

**Document Code:** ACT-SP-006  
**Project:** M-Entry (Mobile Entry)  
**Sprint:** Sprint 06  
**Planning Date:** 2026-12-18  
**Sprint Start Date:** To be confirmed  
**Sprint End Date:** To be confirmed  
**Sprint Duration:** To be confirmed  
**Scrum Master:** Moses Otieno Ochieng  
**Product Owner:** To be confirmed  
**Development Team:** To be confirmed  
**Reviewer/Instructor:** Cristian Camilo  
**Repository:** https://github.com/moses-25/M-Entry  
**GitHub Project:** https://github.com/users/moses-25/projects/2

**Planning Status:** Draft for review

---

## 1. Sprint Goal

**Sprint Goal:**

Design and implement the initial User and Organization database models for the M-Entry platform, establishing the foundational data structures required for user identity, system-level roles, organization ownership, and organization membership.

The sprint will build upon the database infrastructure completed in Sprint 05, using the existing SQLAlchemy ORM configuration and asynchronous Alembic migration environment.

The implementation will ensure that users can hold multiple system-level roles and participate in multiple organizations while maintaining a clear distinction between global system roles and organization memberships.

**Expected Outcome:**

By the end of Sprint 06, the backend should contain:

- A User model representing individual platform accounts.
- A Role model representing system-level roles.
- A user-role association model supporting multiple roles per user.
- An Organization model representing organizations using the platform.
- An OrganizationMembership model connecting users to organizations.
- Properly configured SQLAlchemy relationships and database constraints.
- Alembic migrations that create and manage the new database schema.
- Automated tests verifying model relationships, constraints, and database operations.
- Updated technical documentation describing the new database models.

The resulting database foundation should support future authentication, authorization, organization management, and event-level access-control features.

## 2. Selected Product Backlog Items

The primary backlog item for Sprint 06 is the initial implementation of the user and organization data models.

The requirements originate from the previously documented GitHub issue #159, `[ME-S3-05] Initial User and Organization Models`.

Since the original issue is already closed, a new Sprint 06 parent issue and its associated sub-issues will be created to track the planned implementation.

| ID       | User Story / Backlog Item                                                                           | GitHub Issue                                      | Priority | SP      |
| -------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------- | -------- | ------- |
| ME-S6-01 | Implement initial User and Organization database models, relationships, constraints, and migrations | New Sprint 6 issue (to be created); based on #159 | High     | TBD     |
|          | **Total**                                                                                           |                                                   |          | **TBD** |

**Story Points Summary:**

- Total Story Points: To be estimated.
- Number of Selected Backlog Items: 1 proposed parent backlog item.
- Number of Implementation Sub-Issues: To be confirmed.
- Sprint Capacity: To be determined.

**Important Considerations:**

- The original issue #159 provides the initial functional and technical requirements.
- The new Sprint 6 backlog item must preserve the approved M-Entry access-control design.
- The development team must estimate the work before committing to the sprint.
- Implementation must build on the SQLAlchemy and Alembic infrastructure established in Sprint 05.
- Model responsibilities must remain separated between system-level roles and organization memberships.

## 3. Task Breakdown and Assignments

The selected backlog item will be divided into smaller implementation tasks to support controlled development, testing, and review.

The following tasks are proposed. Their corresponding GitHub sub-issues will be created after the planning document is reviewed.

| ID         | Task Description                                                                                  | Related Issue | Assignee       | Estimate |
| ---------- | ------------------------------------------------------------------------------------------------- | ------------- | -------------- | -------- |
| TASK-S6-01 | Review existing user, role, and organization requirements and establish the database model design | ME-S6-01      | To be assigned | TBD      |
| TASK-S6-02 | Implement the User model and system-level Role model with their association                       | ME-S6-01      | To be assigned | TBD      |
| TASK-S6-03 | Implement the Organization and OrganizationMembership models                                      | ME-S6-01      | To be assigned | TBD      |
| TASK-S6-04 | Configure model relationships, foreign keys, indexes, uniqueness constraints, and status fields   | ME-S6-01      | To be assigned | TBD      |
| TASK-S6-05 | Generate, review, and apply Alembic migrations for the new models                                 | ME-S6-01      | To be assigned | TBD      |
| TASK-S6-06 | Implement database integration tests covering model relationships and constraints                 | ME-S6-01      | To be assigned | TBD      |
| TASK-S6-07 | Update database architecture and development documentation                                        | ME-S6-01      | To be assigned | TBD      |
|            | **Total Estimated Effort**                                                                        |               |                | **TBD**  |

**Task Breakdown Guidelines:**

- Every task must contribute directly to the Sprint Goal.
- Each task must have a clear implementation objective.
- Tasks should be completed and reviewed independently where practical.
- Model implementation must follow the existing project architecture.
- Database constraints must enforce important data-integrity rules.
- Migration changes must be reviewed before application.
- Tests must verify actual database behavior, not only model declarations.

**Note:** Story Points and estimated working hours represent different concepts. Story Points measure relative effort, complexity, and uncertainty, while hours estimate working time. Both will be established during backlog refinement and planning.

## 4. Acceptance Criteria

### ME-S6-01 – Initial User and Organization Models

**Description:**

As the M-Entry platform, the system requires a structured database foundation for managing user accounts, system-level roles, organizations, and organization memberships.

The implementation must support users holding multiple system roles and belonging to multiple organizations without mixing global roles with organization-specific membership responsibilities.

**Acceptance Criteria:**

- [ ] A User SQLAlchemy model is implemented with the essential account attributes.
- [ ] The User model stores a password hash field rather than plaintext passwords.
- [ ] A Role model is implemented for system-level roles.
- [ ] A user-role association model supports multiple system roles per user.
- [ ] Duplicate user-role assignments are prevented through database-level uniqueness constraints.
- [ ] An Organization model is implemented with the required organization attributes.
- [ ] An OrganizationMembership model connects users to organizations.
- [ ] A user can belong to multiple organizations.
- [ ] An organization can have multiple members.
- [ ] Duplicate memberships for the same user and organization are prevented.
- [ ] Organization membership is represented separately from system-level roles.
- [ ] Appropriate primary keys, foreign keys, indexes, and uniqueness constraints are configured.
- [ ] Account and organization membership status fields are implemented where required by the approved design.
- [ ] Model relationships are correctly configured using SQLAlchemy 2.x conventions.
- [ ] All models are registered with the existing SQLAlchemy metadata.
- [ ] Alembic migrations create the required database tables and constraints.
- [ ] Migrations can be applied successfully to the configured development database.
- [ ] Database integration tests verify relationships, uniqueness constraints, and foreign-key behavior.
- [ ] The implementation follows the approved M-Entry access-control design.
- [ ] Relevant database documentation is updated.

**Technical Considerations:**

- Use SQLAlchemy 2.x ORM conventions.
- Use the shared declarative Base established in Sprint 05.
- Use the existing model registry.
- Use UUID primary keys where appropriate and maintain consistency with the project's existing database conventions.
- Keep system-level roles separate from organization membership responsibilities.
- Use explicit association models where additional attributes or constraints are required.
- Enforce uniqueness and referential integrity at the database level.
- Consider appropriate deletion behavior for foreign-key relationships.
- Ensure password values are represented only by a password-hash field.
- Keep authentication, password hashing implementation, and authorization logic outside this sprint.
- Use the existing asynchronous Alembic environment for migration generation and execution.
- Use PostgreSQL integration tests to verify actual database behavior.

## 5. Definition of Done (DoD)

The following conditions establish the minimum quality requirements for completing Sprint 06.

- [ ] All acceptance criteria have been satisfied.
- [ ] The implementation follows the established project architecture and coding standards.
- [ ] All five required model responsibilities are represented: User, Role, user-role association, Organization, and OrganizationMembership.
- [ ] Model relationships and constraints are correctly configured.
- [ ] Database-level uniqueness constraints prevent duplicate assignments and memberships.
- [ ] Foreign-key relationships enforce referential integrity.
- [ ] Relevant automated unit and integration tests have been created.
- [ ] All relevant tests pass successfully.
- [ ] PostgreSQL integration tests verify the expected database behavior.
- [ ] Alembic migrations have been generated, reviewed, and successfully applied.
- [ ] Migration upgrade and downgrade behavior has been considered and verified where applicable.
- [ ] No critical or unresolved defects remain.
- [ ] Code has been committed and pushed to the appropriate feature branch.
- [ ] Pull Requests have been created when applicable.
- [ ] Code has undergone review before integration.
- [ ] Required technical documentation has been updated.
- [ ] Changes have been integrated into the target branch.
- [ ] Corresponding GitHub issues have been updated and moved to the appropriate status.
- [ ] Completed functionality has been reviewed and accepted.

**Additional Project-Specific Requirements:**

- [ ] System-level roles must remain distinct from organization membership.
- [ ] Users must support multiple system roles and multiple organization memberships.
- [ ] Passwords must never be stored as plaintext values.
- [ ] The models must use the existing SQLAlchemy Base and model registry.
- [ ] Migration scripts must not introduce unrelated database schema changes.
- [ ] Model design must remain extensible for future event-level roles and usher assignments.
- [ ] No authentication or authorization endpoints should be introduced as part of this sprint.

## 6. Sprint Schedule and Work Plan

The sprint schedule will be finalized after confirming the sprint duration, available development capacity, and task estimates.

| Date / Period   | Planned Activities                                                            | Responsible                     |
| --------------- | ----------------------------------------------------------------------------- | ------------------------------- |
| To be confirmed | Sprint planning, backlog review, and task assignments                         | Scrum Master / Development Team |
| To be confirmed | Review existing access-control requirements and design database relationships | Development Team                |
| To be confirmed | Implement User, Role, and user-role association models                        | Development Team                |
| To be confirmed | Implement Organization and OrganizationMembership models                      | Development Team                |
| To be confirmed | Configure constraints, indexes, and relationships                             | Development Team                |
| To be confirmed | Generate and review Alembic migrations                                        | Development Team                |
| To be confirmed | Implement and execute database integration tests                              | Development Team                |
| To be confirmed | Update documentation and resolve identified defects                           | Development Team                |
| To be confirmed | Sprint review and demonstration                                               | Entire Team                     |
| To be confirmed | Sprint retrospective                                                          | Entire Team                     |

**Sprint Events:**

| Event                | Planned Date    | Participants                               |
| -------------------- | --------------- | ------------------------------------------ |
| Sprint Planning      | To be confirmed | Entire Team                                |
| Daily Scrum          | To be agreed    | Development Team                           |
| Sprint Review        | To be confirmed | Development Team and Reviewer/Stakeholders |
| Sprint Retrospective | To be confirmed | Entire Team                                |

**Note:** The schedule represents the intended work sequence. Adjustments may be made when necessary, provided that the team maintains focus on the Sprint Goal.

## 7. Risks and Mitigation Strategies

The following risks may affect the successful implementation of the Sprint 06 objectives.

| ID         | Risk Description                                                                             | Impact | Probability | Mitigation Strategy                                                                                       |
| ---------- | -------------------------------------------------------------------------------------------- | ------ | ----------- | --------------------------------------------------------------------------------------------------------- |
| RISK-S6-01 | Incorrect interpretation of the approved user and organization access-control requirements   | High   | Medium      | Review existing requirements and architecture documentation before implementing the models.               |
| RISK-S6-02 | Incorrect relationships between users, roles, and organizations                              | High   | Medium      | Establish and review the entity relationships before implementation.                                      |
| RISK-S6-03 | Missing database-level uniqueness or foreign-key constraints                                 | High   | Medium      | Include explicit constraint verification in database integration tests.                                   |
| RISK-S6-04 | Alembic autogeneration produces unintended schema changes                                    | Medium | Medium      | Review generated migration scripts before applying them.                                                  |
| RISK-S6-05 | Migration or integration tests fail because of database configuration differences            | Medium | Medium      | Use the established local PostgreSQL development environment and verify database configuration.           |
| RISK-S6-06 | Model design becomes difficult to extend for future organization and event-level permissions | Medium | Medium      | Keep system-level roles separate from organization memberships and avoid premature permission logic.      |
| RISK-S6-07 | Limited development time affects testing and documentation                                   | Medium | Medium      | Prioritize model integrity, migrations, and integration tests before optional documentation improvements. |

**Risk Assessment Guidelines:**

- **Impact:** The potential consequences of the risk.
- **Probability:** The likelihood of the risk occurring.
- **Mitigation:** Actions to reduce or manage the risk.

Risks should be reviewed throughout the sprint, particularly when database design decisions or migration changes introduce new technical dependencies.

## 8. Dependencies and Constraints

**Dependencies:**

- Completion of Sprint 05 database infrastructure.
- Existing SQLAlchemy asynchronous session and database configuration.
- Shared SQLAlchemy Base and model registry.
- Existing asynchronous Alembic migration environment.
- PostgreSQL development database.
- Existing M-Entry requirements and approved access-control design.
- Original requirements documented in GitHub issue #159.
- Successful review of the proposed database model relationships before implementation.

**Constraints:**

- The implementation must follow the existing M-Entry architecture.
- SQLAlchemy 2.x and PostgreSQL remain the approved database technologies.
- Database migrations must use the existing Alembic configuration.
- No authentication or authorization endpoints will be introduced.
- No event, ticket, order, or payment models will be implemented in this sprint.
- No plaintext passwords may be stored.
- Sprint duration, available capacity, and working-hour estimates have not yet been confirmed.
- Implementation must remain within the agreed Sprint 06 scope.

## 9. Team Agreements and Working Rules

The following working rules will guide Sprint 06 execution.

**Git and Version Control:**

- Follow the agreed Git branching strategy.
- Create a dedicated feature branch for Sprint 06 work.
- Create additional issue-specific branches when appropriate.
- Use descriptive and consistent commit messages.
- Submit Pull Requests for code integration when applicable.
- Require code review before merging.
- Avoid committing secrets, credentials, or environment files.
- Do not introduce unrelated changes into the Sprint 06 branch.

**GitHub Projects Management:**

- Create a new Sprint 06 parent issue and associated sub-issues.
- Reference the original issue #159 as the source of requirements.
- Keep all sprint-related issues updated.
- Assign responsibility to each task.
- Update issue statuses as work progresses.
- Track progress using the established GitHub Projects board.
- Communicate blockers as soon as they are identified.

**Communication and Collaboration:**

- Communicate progress and technical blockers regularly.
- Ask for assistance when facing difficulties.
- Document important technical decisions.
- Coordinate changes that affect other team members.
- Inform the Scrum Master about significant impediments.

**Scope Management:**

- Do not introduce additional scope without discussion.
- Discuss new requirements with the Product Owner or relevant project stakeholders.
- Evaluate the impact of proposed changes.
- Update the backlog when new requirements are identified.
- Keep authentication and authorization implementation outside Sprint 06.

## 10. Sprint Planning Summary

The following table provides a consolidated summary of the proposed Sprint 06 commitment.

| Metric                        | Value                  |
| ----------------------------- | ---------------------- |
| Sprint Number                 | 06                     |
| Sprint Duration               | To be confirmed        |
| Selected Backlog Items        | 1 proposed parent item |
| Selected GitHub Issues        | To be created          |
| Original Requirements Issue   | #159                   |
| Proposed Implementation Tasks | 7                      |
| Total Story Points            | To be estimated        |
| Estimated Working Hours       | To be estimated        |
| Team Members                  | To be confirmed        |
| Sprint Start Date             | To be confirmed        |
| Sprint End Date               | To be confirmed        |

**Sprint Commitment:**

The development team intends to establish the initial user and organization database foundation for M-Entry during Sprint 06.

This includes implementing the User, Role, Organization, user-role association, and OrganizationMembership models, configuring their relationships and database constraints, generating and applying the required Alembic migrations, and verifying the implementation through automated database integration tests.

Successful completion will provide the data foundation required for subsequent authentication, authorization, and organization-management development.

## 11. Approval and Attendance

This section will be completed when the Sprint 06 planning meeting has taken place and the relevant participants have confirmed the sprint commitment.

| Participant          | Role                     | Approval / Confirmation | Date            |
| -------------------- | ------------------------ | ----------------------- | --------------- |
| Moses Otieno Ochieng | Scrum Master / Developer | Pending                 | To be confirmed |
| To be confirmed      | Product Owner            | Pending                 | To be confirmed |
| Cristian Camilo      | Reviewer / Instructor    | Pending                 | To be confirmed |
| To be confirmed      | Development Team         | Pending                 | To be confirmed |

---

## Document Control

| Field           | Description                                 |
| --------------- | ------------------------------------------- |
| Document Title  | Sprint Planning Meeting Minutes – Sprint 06 |
| Document Code   | ACT-SP-006                                  |
| Version         | 1.0                                         |
| Project         | M-Entry (Mobile Entry)                      |
| Organization    | PrimeTek Africa - Codecamp Academy          |
| Program         | Advanced Full-Stack Software Development    |
| Prepared By     | Moses Otieno Ochieng                        |
| Last Updated    | 2026-12-18                                  |
| Document Status | Draft for Review                            |

**End of Document**
