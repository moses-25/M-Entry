# Sprint Planning Meeting – Sprint 03

**Document Code:** ACT-SP-003  
**Project:** M-Entry (Mobile Entry)  
**Sprint:** 03  
**Sprint Start Date:** 30/12/2026
**Sprint End Date:** [To be determined]  
**Scrum Master:** Moses Otieno Ochieng  
**Developer:** Moses Otieno Ochieng  
**Project Reviewer/Instructor:** Cristian Camilo

## 1. Sprint Goal

Establish the M-Entry backend foundation and begin developing the REST API using FastAPI and Supabase PostgreSQL.

The sprint will focus on backend project configuration, database integration, initial data models, user registration, authentication, authorization and automated testing.

The objective is to deliver a functional and maintainable backend foundation that supports subsequent M-Entry modules.

## 2. Selected Sprint Backlog

| Issue    | Backlog Item                                     |
| -------- | ------------------------------------------------ |
| ME-S3-01 | Backend Project Setup                            |
| ME-S3-02 | Environment and Configuration Management         |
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

## 3. Planned Activities

- Establish the FastAPI backend project structure.
- Configure Python dependencies and environment variables.
- Integrate PostgreSQL using SQLAlchemy asynchronous sessions.
- Configure Alembic database migrations.
- Implement initial user, role and organization-related models.
- Implement secure password hashing.
- Develop user registration and login endpoints.
- Implement JWT access and refresh token handling.
- Establish role-based authorization.
- Implement initial organization membership authorization checks.
- Configure Swagger/OpenAPI documentation.
- Write and execute automated API tests.

## 4. Acceptance Criteria

- FastAPI application starts successfully.
- Environment configuration is separated from application code.
- PostgreSQL connection works through SQLAlchemy.
- Alembic can create and apply database migrations.
- Initial database models reflect the approved user and organization relationships.
- Users can register with valid information.
- Public registration assigns the default Attendee role.
- Duplicate email addresses and phone numbers are rejected.
- Users can authenticate using valid credentials.
- Passwords are stored as secure hashes.
- JWT authentication works for protected endpoints.
- Refresh sessions can be rotated and revoked.
- Role and organization membership checks are enforced by the backend.
- Automated tests cover the implemented authentication and authorization functionality.
- API endpoints are documented through OpenAPI.

## 5. Definition of Done

- Implementation follows the agreed architecture.
- Relevant acceptance criteria are satisfied.
- Input validation and error handling are implemented.
- Database changes are managed through Alembic.
- Automated tests pass.
- API documentation is available.
- Code is committed to the appropriate Git branch.
- The work is reviewed before the corresponding issue is closed.

## 6. Sprint Execution Sequence

1. Backend project setup and configuration.
2. Database connection and migration setup.
3. Initial database models.
4. Authentication and security foundation.
5. Registration and login endpoints.
6. JWT session management and authorization.
7. Testing, documentation and final review.

## 7. Dependencies

- Agreed M-Entry system requirements and role-capability matrix.
- Approved database and class diagram documentation.
- Python development environment.
- Docker for local PostgreSQL development.
- Supabase development project and database credentials.
- GitHub repository and development branch.

## 8. Risks and Considerations

- Incorrect database relationships may affect future modules.
- Authentication and authorization errors may expose protected resources.
- Database connection and pooling configuration may differ between local and hosted environments.
- The sprint scope must remain focused on the backend foundation.
- Organization membership and multiple-role support must be reflected correctly in the database design.
- Secrets and database credentials must not be committed to the repository.

## 9. Sprint Scope Exclusions

The following are not targeted for completion in Sprint 03:

- Event management APIs.
- Ticket category and inventory APIs.
- Ticket purchasing and checkout.
- M-Pesa integration.
- Digital ticket generation and QR verification.
- Offline scanner synchronization.
- Full notification and reporting modules.

These will be considered in subsequent sprint planning.

## 10. Summary

Sprint 03 marks the transition of M-Entry from system design into backend implementation. The sprint prioritizes a secure, testable and maintainable FastAPI foundation, integrated with Supabase PostgreSQL, with user authentication and authorization as the first functional application capabilities.

The completed work will provide the foundation for implementing event management, ticketing, payment processing and scanning functionality in future sprints.

## 11. Document Control

**Document Code:** ACT-SP-003  
**Document Title:** Sprint 03 Planning  
**Project:** M-Entry (Mobile Entry)  
**Prepared By:** Moses Otieno Ochieng
