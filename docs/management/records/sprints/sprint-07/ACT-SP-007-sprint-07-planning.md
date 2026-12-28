# Sprint Planning Document: Sprint 07

**Document Code:** ACT-SP-007  
**Project:** M-Entry (Mobile Entry)  
**Sprint:** Sprint 07  
**Planning Date:** 2026-12-28  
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

Establish the foundational authentication and security components for the M-Entry backend by implementing secure password hashing, JWT access-token creation and validation, and reusable FastAPI bearer-token authentication dependencies.

The sprint will build upon the User and Organization database foundation established in Sprint 06 and the existing FastAPI, Pydantic Settings, and SQLAlchemy infrastructure.

The implementation will establish reusable security components that future registration, login, and authorization workflows can build upon without introducing those workflows prematurely.

**Expected Outcome:**

By the end of Sprint 07, the backend should contain:

- A documented authentication and security design.
- Reusable password-hashing and verification utilities using Argon2id.
- Secure JWT access-token creation and validation utilities using PyJWT.
- Environment-backed authentication and JWT configuration.
- A reusable FastAPI HTTP Bearer authentication dependency.
- Consistent authentication failure handling.
- Automated tests covering successful operations and security failure scenarios.
- Updated technical documentation describing the implemented authentication foundation.

The resulting foundation should allow subsequent development to integrate authentication into M-Entry API endpoints while maintaining a clear separation between authentication and authorization.

## 2. Selected Product Backlog Items

### 2.1 Primary Product Backlog Item

| Field             | Description                                                        |
| ----------------- | ------------------------------------------------------------------ |
| Issue ID          | #242                                                               |
| Issue Reference   | ME-S7-01                                                           |
| Title             | Authentication and Security Foundation                             |
| Priority          | To be confirmed                                                    |
| Sprint Allocation | Sprint 07                                                          |
| Status on GitHub  | Open                                                               |
| Objective         | Establish reusable backend authentication and security components. |

**Expected Outcome:**

A secure and reusable authentication foundation that supports password verification, JWT access-token management, and HTTP Bearer authentication through FastAPI.

### 2.2 Selected GitHub Issues

The parent backlog item has been divided into six implementation sub-issues.

| Issue                                                  | Backlog Item                                                  | Priority        | Story Points |
| ------------------------------------------------------ | ------------------------------------------------------------- | --------------- | ------------ |
| [#243](https://github.com/moses-25/M-Entry/issues/243) | Review Authentication Requirements and Define Security Design | To be confirmed | TBD          |
| [#244](https://github.com/moses-25/M-Entry/issues/244) | Implement Password Hashing and Verification Utilities         | To be confirmed | TBD          |
| [#245](https://github.com/moses-25/M-Entry/issues/245) | Configure JWT Settings and Implement Access Token Utilities   | To be confirmed | TBD          |
| [#246](https://github.com/moses-25/M-Entry/issues/246) | Implement FastAPI Bearer Token Authentication Dependency      | To be confirmed | TBD          |
| [#247](https://github.com/moses-25/M-Entry/issues/247) | Implement Authentication and Security Automated Tests         | To be confirmed | TBD          |
| [#248](https://github.com/moses-25/M-Entry/issues/248) | Document Authentication and Security Foundation               | To be confirmed | TBD          |

**Story Points Summary:**

- Parent backlog items: 1.
- Implementation sub-issues: 6.
- Total selected issues: 7, including the parent.
- Total story points: To be estimated.
- Sprint capacity: To be confirmed.
- Estimated working hours: To be determined.

**Planning Considerations:**

- Issue #242 defines the overall sprint objective and acceptance criteria.
- Issue #243 establishes the security design before implementation begins.
- Issues #244 and #245 depend on the approved security design.
- Issue #246 depends on the JWT implementation.
- Issue #247 validates the complete security foundation.
- Issue #248 documents the actual implemented and tested behavior.
- All implementation decisions must remain consistent with the existing backend architecture.

## 3. Task Breakdown and Implementation Plan

The selected backlog item will be completed through the following implementation tasks.

| ID         | Task Description                                                             | GitHub Issue | Estimate |
| ---------- | ---------------------------------------------------------------------------- | ------------ | -------- |
| TASK-S7-01 | Review authentication requirements and document the approved security design | #243         | TBD      |
| TASK-S7-02 | Implement Argon2id password hashing and verification utilities               | #244         | TBD      |
| TASK-S7-03 | Configure JWT settings and implement access-token creation and validation    | #245         | TBD      |
| TASK-S7-04 | Implement the reusable FastAPI HTTP Bearer authentication dependency         | #246         | TBD      |
| TASK-S7-05 | Implement comprehensive automated authentication and security tests          | #247         | TBD      |
| TASK-S7-06 | Update backend authentication and security documentation                     | #248         | TBD      |
|            | **Total Estimated Effort**                                                   |              | **TBD**  |

### 3.1 Security Design

- Inspect the existing FastAPI application structure.
- Review the existing Pydantic Settings implementation.
- Inspect the User, Role, and UserRole models.
- Review existing database-session and dependency-injection conventions.
- Define the password-hashing approach using Argon2id.
- Define the JWT signing algorithm, claims, subject representation, and expiry behavior.
- Establish authentication configuration requirements.
- Define bearer-token validation and error-handling behavior.
- Document security boundaries and implementation decisions.

### 3.2 Password Security

- Select and configure a maintained password-hashing library supporting Argon2id.
- Implement reusable password-hashing utilities.
- Implement password-verification utilities.
- Ensure independently generated hashes use fresh salts.
- Handle malformed and unsupported password hashes safely.
- Prevent plaintext passwords and sensitive values from being logged or persisted.

### 3.3 JWT Access-Token Management

- Extend the existing application settings with authentication-related configuration.
- Load JWT signing secrets from environment-backed settings.
- Implement JWT access-token creation.
- Implement JWT signature and claim validation.
- Enforce token expiration.
- Reject malformed, expired, incorrectly signed, and invalid-claim tokens.
- Ensure sensitive information is excluded from JWT payloads.
- Use timezone-aware UTC timestamps.

### 3.4 FastAPI Bearer Authentication

- Implement a reusable HTTP Bearer security dependency.
- Extract bearer tokens from incoming requests.
- Delegate token validation to the shared JWT utilities.
- Provide authenticated identity information according to the approved design.
- Return consistent authentication failure responses.
- Keep authentication separate from authorization.

### 3.5 Automated Testing

- Test password hashing and verification.
- Test invalid and malformed password hashes.
- Test JWT creation and validation.
- Test token expiration and invalid signatures.
- Test unsupported algorithms and invalid claims.
- Test missing and invalid bearer credentials.
- Verify authentication errors do not expose sensitive information.
- Execute focused security tests and the full backend test suite.

### 3.6 Technical Documentation

- Document the password-hashing implementation.
- Document JWT configuration and required environment variables.
- Document token claims and expiry behavior.
- Explain how FastAPI routes use the bearer authentication dependency.
- Document authentication failure behavior.
- Explain the distinction between authentication and authorization.
- Provide accurate test execution instructions.
- Update existing documentation rather than creating unnecessary duplicate guides.

## 4. Acceptance Criteria

Sprint 07 will be considered successful when the following conditions are satisfied.

### 4.1 Security Design

- [ ] Existing backend authentication integration points have been inspected.
- [ ] The security design identifies the selected Argon2id implementation.
- [ ] Password hashing and verification behavior is documented.
- [ ] JWT signing algorithm, required claims, subject format, and token lifetime are defined.
- [ ] Environment-backed authentication configuration is documented.
- [ ] Bearer authentication behavior and failure responses are defined.
- [ ] Authentication and authorization responsibilities are clearly separated.
- [ ] Security-sensitive implementation decisions are documented and reviewed.

### 4.2 Password Security

- [ ] Password hashing uses Argon2id.
- [ ] Plaintext passwords can be securely hashed.
- [ ] Correct passwords successfully verify against their stored hashes.
- [ ] Incorrect passwords fail verification safely.
- [ ] Repeated hashing of the same password produces independently salted hashes.
- [ ] Malformed and unsupported hashes are handled safely.
- [ ] Plaintext passwords are never persisted or logged.
- [ ] Password utilities are reusable and independent of API route handlers.

### 4.3 JWT Access Tokens

- [ ] JWT configuration is integrated into the existing Pydantic Settings system.
- [ ] Signing secrets are supplied through environment-backed configuration.
- [ ] Secrets are not hardcoded, committed, logged, or exposed.
- [ ] Access tokens are generated using the approved signing algorithm.
- [ ] Required claims and subject representation follow the approved design.
- [ ] Token expiration is enforced.
- [ ] Token signature verification is enforced.
- [ ] Unsupported algorithms and invalid claims are rejected.
- [ ] Malformed, expired, and incorrectly signed tokens are rejected.
- [ ] Passwords and password hashes are excluded from token payloads.

### 4.4 FastAPI Bearer Authentication

- [ ] A reusable FastAPI HTTP Bearer authentication dependency is implemented.
- [ ] Incoming bearer credentials are extracted and validated.
- [ ] Token validation uses the shared JWT utilities.
- [ ] Authenticated identity information is exposed according to the approved contract.
- [ ] Missing and invalid credentials produce appropriate HTTP responses.
- [ ] Authentication errors do not expose internal implementation details.
- [ ] Authentication remains separate from authorization.

### 4.5 Automated Testing

- [ ] Password hashing and verification tests pass.
- [ ] JWT creation and validation tests pass.
- [ ] Token expiry and invalid-signature tests pass.
- [ ] Invalid claims and malformed-token tests pass.
- [ ] Authentication configuration validation is tested.
- [ ] Bearer authentication success and failure cases are tested.
- [ ] Sensitive information is not exposed in error responses or relevant logs.
- [ ] Tests use synthetic identities and test-only secrets.
- [ ] Focused security tests pass.
- [ ] The full backend test suite passes, or remaining failures and environmental prerequisites are documented accurately.

### 4.6 Documentation

- [ ] Documentation reflects the actual implementation.
- [ ] Authentication environment variables are accurately documented.
- [ ] JWT claims, signing algorithm, and expiry behavior are documented.
- [ ] Bearer dependency usage is explained.
- [ ] Authentication and authorization limitations are clearly stated.
- [ ] Examples use placeholders and synthetic values.
- [ ] Test commands and prerequisites are documented.
- [ ] Existing documentation is updated without unnecessary duplication.

## 5. Definition of Done (DoD)

A Sprint 07 task will only be considered complete when its applicable requirements below have been satisfied.

### 5.1 Implementation Quality

- [ ] Implementation follows the existing FastAPI backend architecture.
- [ ] Existing Pydantic Settings conventions are preserved.
- [ ] Security utilities remain separate from API route handlers.
- [ ] Changes are limited to the scope of the assigned GitHub issue.
- [ ] No unnecessary configuration or dependency patterns are introduced.
- [ ] Sensitive values are protected throughout the implementation.

### 5.2 Testing and Verification

- [ ] Relevant automated tests have been implemented.
- [ ] Both successful and failure scenarios are tested.
- [ ] Existing tests are not weakened or removed to accommodate new implementation.
- [ ] Focused tests pass.
- [ ] The full backend test suite is executed.
- [ ] Actual commands and results are recorded in the relevant issue or pull request.
- [ ] Any unresolved failures or environment-dependent skips are reported accurately.

### 5.3 Security Requirements

- [ ] Passwords are never stored as plaintext.
- [ ] JWT secrets are never committed to the repository.
- [ ] Token validation enforces the approved algorithm, signature, claims, and expiry.
- [ ] Authentication failures do not reveal sensitive information.
- [ ] Token payloads do not contain passwords or password hashes.
- [ ] Authentication and authorization remain separate responsibilities.

### 5.4 Documentation

- [ ] Relevant technical documentation is updated.
- [ ] Configuration requirements are accurately described.
- [ ] Usage examples match the actual implementation.
- [ ] Future functionality is not presented as already implemented.
- [ ] No real credentials, passwords, or live tokens are included.

### 5.5 Version Control and Review

- [ ] Work is completed on the appropriate issue-specific feature branch.
- [ ] Commit messages follow the established project convention.
- [ ] No unrelated changes are included.
- [ ] Changes are pushed to the remote repository when ready for review.
- [ ] Pull Requests are created where applicable.
- [ ] Changes are reviewed before integration.
- [ ] Relevant GitHub issues are updated.
- [ ] Completed changes are integrated into the target branch following approval.

## 6. Sprint Execution Sequence and Schedule

The implementation sequence will follow the technical dependencies between the security design, password utilities, JWT utilities, bearer authentication, automated testing, and documentation.

### 6.1 Planned Execution Sequence

| Sequence | Activity                                           | GitHub Issue | Dependency                        |
| -------- | -------------------------------------------------- | ------------ | --------------------------------- |
| 1        | Review requirements and establish security design  | #243         | Sprint 6 foundation               |
| 2        | Implement password hashing and verification        | #244         | Approved security design          |
| 3        | Configure JWT settings and access-token utilities  | #245         | Approved security design          |
| 4        | Implement FastAPI bearer authentication dependency | #246         | JWT utilities                     |
| 5        | Implement comprehensive security tests             | #247         | Design and implementation         |
| 6        | Update authentication and security documentation   | #248         | Verified implementation and tests |

Password utilities and JWT utilities may proceed independently after the security design has been approved.

### 6.2 Planned Sprint Schedule

| Date / Period   | Planned Activities                                | Responsible                     |
| --------------- | ------------------------------------------------- | ------------------------------- |
| To be confirmed | Sprint planning and backlog review                | Scrum Master / Development Team |
| To be confirmed | Authentication requirements and security design   | Development Team                |
| To be confirmed | Password hashing and verification implementation  | Development Team                |
| To be confirmed | JWT configuration and access-token implementation | Development Team                |
| To be confirmed | FastAPI bearer authentication integration         | Development Team                |
| To be confirmed | Automated security testing and defect resolution  | Development Team                |
| To be confirmed | Technical documentation                           | Development Team                |
| To be confirmed | Sprint review and demonstration                   | Development Team / Reviewer     |
| To be confirmed | Sprint retrospective                              | Development Team                |

### 6.3 Sprint Events

| Event                | Planned Date    | Participants                               |
| -------------------- | --------------- | ------------------------------------------ |
| Sprint Planning      | 2026-12-28      | To be confirmed                            |
| Daily Scrum          | To be agreed    | Development Team                           |
| Sprint Review        | To be confirmed | Development Team and Reviewer/Stakeholders |
| Sprint Retrospective | To be confirmed | Development Team                           |

**Note:** The schedule is provisional. Sprint duration, working capacity, and task estimates must be confirmed before a final sprint commitment is established.

## 7. Risks and Mitigation Strategies

| ID         | Risk Description                                                    | Impact | Probability | Mitigation Strategy                                                                                       |
| ---------- | ------------------------------------------------------------------- | ------ | ----------- | --------------------------------------------------------------------------------------------------------- |
| RISK-S7-01 | Incorrect security design decisions                                 | High   | Medium      | Review existing architecture and security requirements before implementation.                             |
| RISK-S7-02 | Weak or incorrectly configured password hashing                     | High   | Medium      | Use a maintained Argon2id implementation and verify its configuration through automated tests.            |
| RISK-S7-03 | JWT signing secrets are exposed or incorrectly configured           | High   | Medium      | Use environment-backed configuration and validate required settings safely.                               |
| RISK-S7-04 | Incorrect JWT claim or expiry validation                            | High   | Medium      | Define the token contract first and test valid and invalid token scenarios.                               |
| RISK-S7-05 | Authentication errors expose sensitive information                  | High   | Medium      | Standardize failure responses and test for sensitive-data leakage.                                        |
| RISK-S7-06 | Authentication becomes coupled to authorization logic               | High   | Medium      | Maintain a clear boundary between identity verification and permission evaluation.                        |
| RISK-S7-07 | Integration conflicts with existing FastAPI dependencies            | Medium | Medium      | Inspect existing dependency patterns before implementing bearer authentication.                           |
| RISK-S7-08 | Insufficient automated security coverage                            | High   | Medium      | Map parent acceptance criteria to explicit automated tests.                                               |
| RISK-S7-09 | Documentation describes functionality that has not been implemented | Medium | Medium      | Verify documentation against the final code, settings, and tests.                                         |
| RISK-S7-10 | Limited development time affects completion                         | Medium | Medium      | Prioritize security design, core implementation, and automated verification before optional improvements. |

**Risk Assessment Guidelines:**

- **Impact:** Potential consequences if the risk occurs.
- **Probability:** Likelihood of the risk occurring.
- **Mitigation:** Actions intended to prevent or reduce the risk.

Risks should be reviewed throughout the sprint, particularly when security-sensitive implementation decisions or integration issues arise.

## 8. Dependencies and Constraints

### 8.1 Technical Dependencies

Sprint 07 builds upon the following previously established components:

- Sprint 03 FastAPI and PostgreSQL backend foundation.
- Existing Pydantic Settings configuration.
- Existing asynchronous SQLAlchemy database infrastructure.
- Sprint 04 database-session factory and FastAPI database dependency.
- Sprint 05 SQLAlchemy ORM and Alembic foundation.
- Sprint 06 User, Role, user-role association, Organization, and OrganizationMembership database foundation.
- Existing backend automated-testing infrastructure.
- Existing GitHub repository and project-management workflow.

**Primary prerequisite:** Sprint 6 User and Organization database foundation, tracked under issue #196.

### 8.2 Technology Requirements

| Component                    | Technology                                                                  |
| ---------------------------- | --------------------------------------------------------------------------- |
| Backend Framework            | FastAPI                                                                     |
| Language                     | Python                                                                      |
| Application Configuration    | Pydantic Settings                                                           |
| Password Hashing             | Argon2id                                                                    |
| Password Hashing Integration | Maintained Python password-hashing library, selected during security design |
| Token Format                 | JSON Web Token (JWT)                                                        |
| JWT Library                  | PyJWT                                                                       |
| Token Transport              | HTTP Bearer Authentication                                                  |
| Database                     | PostgreSQL                                                                  |
| ORM                          | SQLAlchemy 2.x                                                              |
| Testing                      | Existing backend testing framework                                          |
| Version Control              | Git and GitHub                                                              |

### 8.3 Constraints

- The existing FastAPI architecture must be preserved.
- Authentication configuration must use the existing Pydantic Settings system.
- Password hashing must use Argon2id.
- JWT implementation must use PyJWT.
- JWT secrets must remain outside version-controlled source files.
- Token validation must enforce the approved security requirements.
- Authentication utilities must remain reusable and independent of route handlers.
- Existing database models must not be changed without an explicitly justified requirement.
- Authentication must remain separate from authorization.
- Sprint implementation must remain within the approved scope.

## 9. Scope Exclusions

The following activities are explicitly outside the scope of Sprint 07:

- User registration endpoints and workflows.
- Login endpoints and workflows.
- Logout workflows.
- Password-reset and password-recovery workflows.
- Refresh-token issuance, rotation, persistence, and revocation.
- Full role-based access-control implementation.
- Organization membership authorization.
- Event-specific permissions.
- Usher assignment and authorization.
- Multi-factor authentication.
- Account lockout and rate limiting.
- Session and device management.
- Token deny-lists and distributed session storage.
- Frontend authentication integration.

These features will be considered in subsequent development planning after the foundational authentication components have been implemented and verified.

**Important Architectural Boundary:**

Sprint 07 establishes the ability to verify credentials and authenticate requests. It does not establish the complete authorization system.

Future authorization decisions must rely on trusted server-side permission data rather than treating role claims embedded in a token as the sole source of current permissions.

## 10. Team Agreements and Working Rules

The following working rules will guide Sprint 07 execution.

### 10.1 Git and Version Control

- Follow the established Git branching strategy.
- Create a dedicated issue-specific feature branch for each implementation issue.
- Use descriptive and consistent commit messages.
- Submit Pull Requests for integration where applicable.
- Review changes before merging.
- Never commit environment files, JWT secrets, or credentials.
- Avoid unrelated changes in sprint branches.
- Preserve the separation between frontend and backend development workstreams.

### 10.2 GitHub Projects Management

- Track Sprint 07 through parent issue #242 and its associated sub-issues.
- Use the corrected issue identifier `[ME-S7-01]`.
- Keep issue descriptions, acceptance criteria, and dependencies aligned with the approved scope.
- Update issue statuses as work progresses.
- Link relevant Pull Requests to their corresponding issues.
- Record blockers and implementation evidence in the relevant issues.
- Use the existing GitHub Projects board to monitor progress.

### 10.3 Communication and Collaboration

- Communicate significant technical decisions and blockers.
- Document security-sensitive implementation decisions.
- Review design decisions before dependent implementation begins.
- Report unresolved technical assumptions rather than silently making unsupported decisions.
- Coordinate changes that affect existing backend components.

### 10.4 Scope Management

- Do not introduce additional authentication or authorization functionality without review.
- Keep registration, login, refresh-token, and full authorization workflows outside the sprint.
- Evaluate proposed changes against the Sprint Goal.
- Update the product backlog when new requirements are identified.
- Prioritize secure implementation and verifiable results over unnecessary expansion of scope.

## 11. Sprint Planning Summary

Sprint 07 focuses on establishing the authentication and security foundation for the M-Entry backend.

The sprint will build upon the User and Organization database foundation delivered in Sprint 06 and the existing FastAPI application architecture.

The selected work consists of one parent issue and six implementation sub-issues covering security design, password hashing, JWT access-token management, bearer authentication, automated testing, and technical documentation.

### 11.1 Consolidated Sprint Summary

| Metric                    | Value                                  |
| ------------------------- | -------------------------------------- |
| Sprint Number             | 07                                     |
| Sprint Goal               | Authentication and Security Foundation |
| Document Code             | ACT-SP-007                             |
| Parent GitHub Issue       | #242                                   |
| Sprint Identifier         | ME-S7-01                               |
| Selected Backlog Items    | 1 parent item                          |
| Implementation Sub-Issues | 6                                      |
| Total Selected Issues     | 7                                      |
| Total Story Points        | To be estimated                        |
| Estimated Working Hours   | To be determined                       |
| Sprint Start Date         | 2026-12-28                             |
| Sprint End Date           | 2026-01-01                             |
| Development Team          | To be confirmed                        |

### 11.2 Sprint Commitment

The intended Sprint 07 outcome is a secure and reusable backend authentication foundation for M-Entry.

The development work will establish Argon2id password hashing, JWT access-token creation and validation, and reusable FastAPI bearer authentication dependencies.

The implementation will be supported by automated security tests and technical documentation that accurately describes the delivered functionality.

Successful completion will prepare the backend for subsequent registration, login, and authorization development without prematurely introducing those workflows into the current sprint.

## 12. Approval and Document Control

### 12.1 Planning Approval

This section will be completed after the Sprint 07 planning commitment has been reviewed and confirmed by the relevant participants.

| Participant          | Role                     | Approval / Confirmation | Date            |
| -------------------- | ------------------------ | ----------------------- | --------------- |
| Moses Otieno Ochieng | Scrum Master / Developer | Pending                 | To be confirmed |
| To be confirmed      | Product Owner            | Pending                 | To be confirmed |
| Cristian Camilo      | Reviewer / Instructor    | Pending                 | To be confirmed |
| To be confirmed      | Development Team         | Pending                 | To be confirmed |

### 12.2 Document Control

| Field           | Description                              |
| --------------- | ---------------------------------------- |
| Document Title  | Sprint Planning Document: Sprint 07      |
| Document Code   | ACT-SP-007                               |
| Version         | 1.0                                      |
| Project         | M-Entry (Mobile Entry)                   |
| Organization    | PrimeTek Africa - Codecamp Academy       |
| Program         | Advanced Full-Stack Software Development |
| Prepared By     | Moses Otieno Ochieng                     |
| Planning Date   | 2026-12-28                               |
| Last Updated    | 2026-12-28                               |
| Document Status | Draft for Review                         |

**End of Document**
