# M-Entry

# M-Entry (Mobile Entry)

M-Entry is a web-based event ticketing and management platform designed to simplify event organization, ticket distribution, payment processing, and entry verification.

## Project Structure

| Directory | Description                         |
| --------- | ----------------------------------- |
| `client/` | React frontend application          |
| `server/` | FastAPI backend application         |
| `docs/`   | Technical and project documentation |

## Technology Stack

### Frontend

- React.js
- JavaScript

### Backend

- Python
- FastAPI
- Pydantic
- SQLAlchemy
- PostgreSQL
- Alembic
- Redis
- Celery

### Infrastructure and Integrations

- Supabase PostgreSQL
- Resend
- Twilio

## Development

The frontend and backend are maintained as separate applications within the same repository.

For backend environment configuration and the [SQLAlchemy ORM and Alembic migration workflow](docs/development/environment-configuration.md#database-migrations-with-alembic), see the [Backend Environment Configuration](docs/development/environment-configuration.md) guide.

For the implemented User, Role, UserRole, Organization, and OrganizationMembership models, tables, constraints, and migration history, see the [User and Organization Database Schema](docs/architecture/user-organization-database-schema.md) document.

For frontend API base URL and development proxy configuration, see the [Frontend Environment Configuration](client/docs/development/frontend-environment-configuration.md) guide.

For the verified FastAPI capabilities, live health/readiness integration, and capabilities still on mock data, see the [FastAPI Integration Status](docs/development/fastapi-integration-status.md) record.

For the client unit, component, network-boundary, and workflow test setup, see the [Frontend Testing](client/docs/development/frontend-testing.md) guide.

For the local Docker-based backend environment, see the [Docker Development Environment](docs/development/docker-development.md) guide.

For Dockerized frontend development, production serving verification, and the [chosen deployment path](client/docs/development/frontend-docker-environment.md#deployment-path) versus Vercel source deployment, see the [Frontend Docker Environment](client/docs/development/frontend-docker-environment.md) guide.

Refer to the documentation directory for architecture decisions, requirements, diagrams, and development guidelines.

## Project Status

Under active development.

## License

See the `LICENSE` file for licensing information.
