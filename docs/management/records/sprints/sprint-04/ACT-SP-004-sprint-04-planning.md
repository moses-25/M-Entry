# Sprint Planning Meeting – Sprint 04

**Document Code:** ACT-SP-004  
**Project:** M-Entry (Mobile Entry)  
**Sprint:** 04  
**Sprint Start Date:** 07-12-2026
**Sprint End Date:** 11-12-2026
**Scrum Master:** Moses Otieno Ochieng  
**Developer:** Moses Otieno Ochieng  
**Project Reviewer/Instructor:** Cristian Camilo

## 1. Sprint Goal

Complete the outstanding backend development tasks carried forward from Sprint 03.

Sprint 04 will continue the implementation of the M-Entry backend foundation using FastAPI and PostgreSQL. The sprint will focus on completing and integrating any remaining database infrastructure, SQLAlchemy models, database migrations, user and organization models, authentication, authorization, and backend API testing.

The objective is to ensure that the backend foundation established during Sprint 03 is complete, functional, tested, and ready to support subsequent M-Entry modules.

Sprint 04 will prioritize unfinished Sprint 03 requirements rather than introducing new application features.

## 2. Selected Sprint Backlog

The following Sprint 03 backlog items will be reviewed to identify work that remains incomplete and needs to be carried into Sprint 04.

| Issue    | Backlog Item                                     |
| -------- | ------------------------------------------------ |
| ME-S3-03 | PostgreSQL Database Integration                  |
| ME-S3-04 | SQLAlchemy Models and Database Migrations        |
| ME-S3-05 | Initial User and Organization Models             |
| ME-S3-06 | Authentication and Security Foundation           |
| ME-S3-07 | User Registration API                            |
| ME-S3-08 | Login and JWT Authentication API                 |
| ME-S3-09 | Refresh Token and Logout Management              |
| ME-S3-10 | Role-Based Access Control                        |
| ME-S3-11 | Organization Membership Authorization Foundation |
| ME-S3-12 | Backend API Testing and Documentation            |

**Backlog Selection Note:** These are carry-over candidates from Sprint 03, not automatically selected tasks. Each issue must be reviewed against its implementation, tests, documentation, and integration status. Fully completed items will be excluded from the final Sprint 04 backlog.

Backend project setup and environment configuration (ME-S3-01 and ME-S3-02) are not targeted for repetition unless the technical review identifies outstanding defects.

## 3. Planned Activities

- Review the implementation status of Sprint 03 backend issues.
- Identify unfinished work and establish the Sprint 04 carry-over backlog.
- Complete any outstanding PostgreSQL database integration requirements.
- Finalize SQLAlchemy asynchronous database engine and session management, if incomplete.
- Complete Alembic database migration configuration and verification, if incomplete.
- Finalize the initial user and organization database models.
- Complete outstanding authentication and security functionality.
- Complete user registration and login API functionality.
- Finalize JWT access token and refresh token management.
- Complete role-based access control.
- Complete organization membership authorization checks.
- Perform backend integration and regression testing.
- Update Swagger/OpenAPI and relevant backend documentation.
- Integrate verified changes into the main branch.

## 4. Acceptance Criteria

The following acceptance criteria apply to the outstanding Sprint 03 requirements selected for Sprint 04.

- PostgreSQL database integration works in the required development environments.
- SQLAlchemy asynchronous database sessions are configured and usable by the backend.
- Alembic can generate and apply the required database migrations.
- Initial user and organization models reflect the approved system requirements.
- User registration works with valid information.
- Public registration assigns the default Attendee role.
- Duplicate email addresses and phone numbers are rejected.
- Users can authenticate using valid credentials.
- Passwords are stored as secure hashes.
- JWT authentication works for protected endpoints.
- Refresh sessions can be rotated and revoked according to the agreed implementation.
- Role-based access checks are enforced by the backend.
- Organization membership authorization is enforced where required.
- Automated tests cover the outstanding database, authentication, and authorization functionality.
- API documentation reflects the implemented endpoints.
- All selected carry-over tasks satisfy their respective acceptance criteria.

## 5. Definition of Done

- Implementation follows the agreed M-Entry architecture.
- Relevant acceptance criteria are satisfied.
- Input validation and error handling are implemented.
- Database changes are managed through Alembic where applicable.
- Relevant automated tests are implemented and pass.
- API documentation is updated.
- Code is committed to the appropriate Git branch.
- A Pull Request is created where applicable.
- Changes are reviewed before merging.
- Completed changes are integrated into the main branch.
- The corresponding GitHub issue accurately reflects the completed work.
- No critical unresolved defects remain in the completed functionality.

## 6. Sprint Execution Sequence

1. Review Sprint 03 implementation and identify outstanding tasks.
2. Finalize the Sprint 04 carry-over backlog.
3. Complete outstanding database integration and SQLAlchemy infrastructure.
4. Complete outstanding database models and migrations.
5. Complete outstanding authentication and security functionality.
6. Complete registration, login, and token management requirements.
7. Complete role-based access control and organization membership authorization.
8. Perform backend integration testing and regression testing.
9. Update documentation and conduct final review.

The execution sequence may be adjusted according to technical dependencies and the actual state of the existing implementation.

## 7. Dependencies

- Existing Sprint 03 backend implementation.
- Agreed M-Entry system requirements and role-capability matrix.
- Approved database and class diagram documentation.
- Existing FastAPI project structure and environment configuration.
- PostgreSQL development database.
- Docker and Docker Compose for local database development.
- Supabase development project and database credentials where required.
- SQLAlchemy asynchronous database support.
- Alembic database migration tooling.
- GitHub repository and main development branch.

## 8. Risks and Considerations

- Some Sprint 03 issues may be marked as completed without all implementation requirements being satisfied.
- Existing database configuration may require additional verification across local Docker and Supabase environments.
- Incomplete database models or migrations may affect authentication and other dependent backend components.
- Authentication and authorization errors may expose protected resources.
- Refresh token management may introduce security and session-management challenges.
- Limited development time may affect the completion of all carry-over tasks.
- Existing functionality must not be unnecessarily rewritten when it already satisfies the acceptance criteria.
- Secrets and database credentials must not be committed to the repository.
- Sprint 04 must remain focused on completing Sprint 03 work.

## 9. Sprint Scope Exclusions

Sprint 04 will not introduce new business functionality outside the outstanding Sprint 03 backend foundation and API development requirements.

The following remain outside the scope of this sprint:

- Event management APIs.
- Ticket category and inventory APIs.
- Ticket purchasing and checkout.
- M-Pesa integration.
- Digital ticket generation and QR verification.
- Offline scanner synchronization.
- Full notification and reporting modules.
- New frontend feature development.

These features will be considered in subsequent sprint planning after the backend foundation has been completed and verified.

## 10. Summary

Sprint 04 continues the backend development work initiated during Sprint 03. Rather than starting a new development phase, this sprint focuses on completing the outstanding requirements from the backend foundation and API development backlog.

The sprint prioritizes the verification and completion of database integration, SQLAlchemy models, database migrations, user and organization models, authentication, authorization, and backend testing.

The team will first review the actual implementation status of Sprint 03 issues to identify which requirements remain incomplete. Only verified outstanding work will be included in the final Sprint 04 commitment.

Successful completion of Sprint 04 will provide a stable, integrated, and tested backend foundation for M-Entry, allowing subsequent development to progress toward event management, ticketing, payment processing, and scanning functionality.

## 11. Document Control

**Document Code:** ACT-SP-004  
**Document Title:** Sprint 04 Planning  
**Project:** M-Entry (Mobile Entry)  
**Prepared By:** Moses Otieno Ochieng
