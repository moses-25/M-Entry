# Pending Organization Backend Implementation

**Status:** Backend organization APIs are not implemented on `main`.\
**Frontend status:** `#217` uses a clearly labeled in-memory mock organization
service in `client/src/features/organizations/mockOrganizations.js`.

The approved database schema already defines organizations, memberships,
`OWNER`/`MANAGER` organization roles, and `ACTIVE`/`SUSPENDED`/`REMOVED`
membership statuses. No FastAPI router or OpenAPI contract exposes those records
yet.

## Proposed endpoint contract to implement and approve

These paths are proposals only. They do not exist on the backend and require
review before implementation.

### `GET /organizations`

Returns organizations where the authenticated user has an `ACTIVE` membership
and the organization itself is `ACTIVE`.

Proposed response:

```json
{
  "organizations": [
    {
      "organization_id": "uuid",
      "organization_name": "Nairobi Live Collective",
      "description": "Independent live music and culture events in Nairobi.",
      "contact_email": "hello@example.com",
      "contact_phone": "+254700100100",
      "status": "ACTIVE",
      "organization_role": "OWNER",
      "membership_status": "ACTIVE",
      "joined_at": "2025-01-15T08:00:00Z"
    }
  ]
}
```

Open decisions requiring approval:

- Response field naming: snake_case above vs the frontend's current camelCase
  mapping convention.
- Whether one organization or multiple memberships per organization can be
  returned. The approved schema permits one membership row per
  `(organization_id, user_id)`.
- Pagination/filter contract for users with many memberships.
- Error payload shape for unauthenticated and inactive-account requests.

### Organization-scoped request context

Every organization-scoped endpoint must validate the user's active membership
on the server. The frontend needs an approved transport convention before real
integration:

- path-scoped resources such as `/organizations/{organization_id}/events`, or
- a documented request header or query parameter.

The mock context does not invent a header or token transport. Feature services
must consume the active organization identifier from `useOrganizations()` and
pass it through the approved API contract once determined.

### Revoked, suspended, and inactive access

Proposed behavior:

- Removed or suspended membership returns `403` with a stable
  machine-readable code.
- Inactive organizations reject organization-scoped requests with `403`.
- The frontend removes stale organization choices and prompts the user to pick
  another active organization.
- Backend authorization remains authoritative on every request, including
  requests already loaded in the browser.

## Current mock behavior

- `OrganizationProvider` loads memberships asynchronously after authentication
  and exposes loading, ready, empty, error, switching, and revoked access
  states.
- `OrganizationSwitcher` allows switching among active returned memberships and
  displays the membership role.
- An authenticated user with no active memberships sees an explicit empty
  state. The attendee and usher UI paths do not require organization membership.
- Organization selection is in memory only and is cleared with the mock
  session. Nothing is persisted in browser storage.
- `mockOrganizations.js` seed data exists only to exercise UI states:
  - `grace@example.com`: `OWNER` of two active organizations plus one removed
    membership.
  - `daniel@example.com`: `MANAGER` of one active organization.
  - `amina@example.com` and `brian.ochieng@example.com`: no organization
    memberships.
- Revoking a membership in the mock store causes it to disappear from the list
  and causes selection attempts to fail with a `403` revoked-access error.

## Frontend switch-over checklist

1. Approve and implement the backend contract above.
2. Replace `listMyOrganizations` and `getMyOrganization` mock calls with the
   centralized API client and approved schema mapping.
3. Apply the approved organization-scoping convention consistently in feature
   services and tests.
4. Remove mock-specific organization data and notes from review builds.
5. Add integration coverage for revoked membership, inactive organizations,
   multi-organization switching, and forbidden responses.
