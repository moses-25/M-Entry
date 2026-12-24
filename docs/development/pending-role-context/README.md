# Pending Role Context and Application Shell Backend Contracts

**Status:** Backend role-aware endpoints and authorization policies are not
implemented on `main`.\
**Frontend status:** `#218` derives the shell workspace from the authenticated
user's API-provided system roles and the active organization membership returned
by the mock organization service.

## Frontend role-resolution behavior

`client/src/features/app-shell/workspaceContext.js` resolves one primary
workspace context for navigation and dashboard entry points:

1. Active organization membership role `OWNER` → Owner workspace.
2. Active organization membership role `MANAGER` → Manager workspace.
3. System role `USHER` → Usher check-in workspace only.
4. System role `ATTENDEE` → Attendee ticket workspace.
5. System role `ORGANIZER` without an active organization → organization access
   required empty context.
6. Otherwise → restricted empty workspace.

Owner and Manager contexts are deliberately not conflated:

- Owner context marks organization administration and event operations as
  available.
- Manager context marks only event operations as available; organization
  administration remains owner-only.
- Usher context exposes assigned check-in capability only, even if another
  personal role is present.
- Attendee context exposes personal tickets and public discovery only.

These flags shape navigation and presentation only. They are not a security
boundary. FastAPI must reject unauthorized operations on every request.

## Organization and user context contract requirements

Backend authentication responses must provide trusted, current fields for:

- user system roles (`ADMINISTRATOR`, `ORGANIZER`, `ATTENDEE`, `USHER`), and
- each active organization membership including `organizationRole`
  (`OWNER`/`MANAGER`) and membership status.

Pending backend work must also define:

- how user role changes invalidate or refresh active tokens/sessions;
- how revoked organization memberships affect organization-scoped requests;
- whether organization membership roles are included in the login response,
  `/users/me`, or organization endpoints;
- the forbidden (`403`) response schema and stable error codes so the frontend
  can show safe, consistent feedback.

## Forbidden responses

`client/src/api/client.js` emits `API_FORBIDDEN_EVENT` when an API request
returns HTTP `403`. `AppShell` listens for that event and displays a generic
safe alert with dismissal. A `401` continues to clear the mock session through
`API_UNAUTHORIZED_EVENT`.

This generic handler is not a substitute for domain-specific error handling
where a feature needs to explain an action-specific failure.

## Current mock behavior

- Navigation items are limited to implemented routes. Later frontend issues
  extend the same navigation configuration as their protected routes are added.
- Dashboards use API-provided user and organization context only; no fabricated
  statistics, recent activity, orders, or attendee records are shown.
- Shell includes responsive desktop sidebar, mobile menu, organization switcher
  for organization-scoped contexts, role context, account details, and backend
  authority notice.
- Demo accounts exercise the contexts:
  - `grace@example.com`: Owner workspace with two active organizations.
  - `daniel@example.com`: Manager workspace for one organization.
  - `amina@example.com`: Attendee workspace.
  - `brian.ochieng@example.com`: Usher check-in workspace.

## Frontend switch-over checklist

1. Confirm the backend response locations for user system roles and active
   organization roles.
2. Replace mock account/context data with real authenticated API data.
3. Add feature-specific 403 handling where the generic shell alert is not
   specific enough.
4. Add real route navigation for role-gated features after their backend
   contracts and frontend pages exist.
5. Verify Owner, Manager, Usher, and Attendee shells against backend-issued
   contexts and forbidden responses.
