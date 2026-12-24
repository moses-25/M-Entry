# Pending Authentication Backend Implementation

**Status:** Backend authentication is not implemented on `main`.\
**Frontend status:** `#215` and `#216` currently use a clearly labeled
in-memory mock auth/session implementation
(`client/src/features/auth/mockAuth.js` and `mockSession.js`).

This folder holds the documentation for backend work required before the
frontend mock can be replaced by real authentication. It does not mean the
endpoints below exist; they are a proposed contract that requires review and
approval before backend implementation.

## Verified current backend state

- FastAPI exposes only `GET /`, `GET /health`, and `GET /ready`
  (`server/app/main.py`).
- `server/app/api/__init__.py`, `server/app/schemas/__init__.py`, and
  `server/app/services/__init__.py` are empty.
- No login, registration, password hashing, JWT, cookie, or session code exists
  in `server/app`.
- `server/app/models/user.py` defines required `first_name`, `last_name`,
  unique lowercase `email`, unique `phone_number`, `password_hash`, and
  `account_status`.
- `server/app/models/role.py`, `user_role.py`, and migration
  `9a8e0b7390e1_seed_system_roles.py` define/seeds `ADMINISTRATOR`,
  `ORGANIZER`, `ATTENDEE`, and `USHER`.
- `server/requirements.txt` includes `passlib`, `argon2-cffi`, `PyJWT`, and
  `email-validator`, but none are used by application code.

## Proposed endpoint contract to implement and approve

All paths are backend-root paths. The frontend proxy strips `/api`, so a
browser request to `/api/...` reaches the corresponding backend root path.

### `POST /auth/register`

Request JSON:

```json
{
  "first_name": "Amina",
  "last_name": "Otieno",
  "email": "amina@example.com",
  "phone_number": "+254700000000",
  "password": "example-password"
}
```

Success response: `201 Created`

```json
{
  "user": {
    "user_id": "uuid",
    "first_name": "Amina",
    "last_name": "Otieno",
    "email": "amina@example.com",
    "phone_number": "+254700000000",
    "account_status": "ACTIVE",
    "roles": ["ATTENDEE"]
  }
}
```

Open decisions requiring approval:

- Exact field naming: snake_case above vs camelCase.
- Whether registration returns a session/token or only the user.
- Password policy and whether confirmation is client-only.
- Email/phone normalization rules.
- Whether registration creates only a user or also organization data.
- Conflict status (`409`) and validation error payload shape.

### `POST /auth/login`

Request JSON (proposed email + password; login identifier requires approval):

```json
{
  "email": "amina@example.com",
  "password": "example-password"
}
```

Success response: `200 OK` with user data and the backend-approved session
mechanism (HTTP-only cookie or token response). The session/token strategy must
be defined before frontend `#216` integration.

Error behavior:

- `401` generic invalid-credentials message.
- `403` suspended/deactivated account.
- `422` field-level validation errors with a stable machine-readable shape.

### Required backend security and validation work

- Implement password hashing and verification using an approved library and
  parameters; never store or log plaintext passwords.
- Add Pydantic request/response schemas and FastAPI routers.
- Normalize email to lowercase before storage to satisfy the existing DB check
  constraint; define phone normalization.
- Enforce duplicate email/phone handling with safe user-facing messages.
- Decide and implement session transport, expiry, refresh, and logout behavior.
- Add backend tests for registration, login, duplicate handling, validation,
  hashing, inactive accounts, and token/cookie behavior.
- Generate and review OpenAPI schemas so frontend field names and errors can be
  aligned without guessing.

## Frontend switch-over checklist

1. Approve and implement the backend contract above.
2. Replace `login` and `register` calls in
   `client/src/features/auth/mockAuth.js` usage with a real auth service that
   calls the centralized `client/src/api` client.
3. Remove mock/demo notices and demo credentials from login/registration pages.
4. Map real backend validation/error responses to existing field errors.
5. Keep token/cookie lifecycle out of `#215`; implement session context and
   protected routes in `#216`.
6. Update tests to cover real contract errors, loading, and success/failure
   states.

## Current mock behavior

- Seeded demo accounts all use password `DemoPass123!`:

  | Account | Email | System roles | Purpose |
  | --- | --- | --- | --- |
  | Amina Otieno | `amina@example.com` | `ATTENDEE` | Attendee ticket wallet and public discovery |
  | Grace Wanjiku | `grace@example.com` | `ORGANIZER` | Owner of two mock organizations; organization switching |
  | Daniel Kimani | `daniel@example.com` | `ORGANIZER` | Manager in one mock organization |
  | Brian Ochieng | `brian.ochieng@example.com` | `USHER` | Event-scoped check-in access only |

- New registrations exist only in memory until page reload.
- Mock login/registration returns user data but no token and creates no real
  backend session.
- Mock credentials are demo-only source data, never real credentials.
- No credentials are logged or persisted in browser storage.

### Frontend `#216` mock session and protected routing

- `AppProviders` wraps the app in `AuthProvider`, which restores an in-memory
  mock session on startup before reporting `AUTHENTICATED` or
  `UNAUTHENTICATED`.
- `mockSession.js` keeps a 30-minute mock session in memory only. It does not
  use localStorage, sessionStorage, cookies, or browser logging; reloading the
  page clears it.
- `/app` is wrapped by `ProtectedRoute`. While session initialization is
  pending, the route shows a loading state instead of redirecting. Once
  initialized, unauthenticated users are redirected to `/login`, preserving the
  internal destination.
- Successful login creates the mock session and navigates to the preserved
  destination or `/app`. Registration creates an in-memory account only and
  does not authenticate the user.
- Logout clears mock session state. A mock expiry timer also clears the
  session, and the API client dispatches `API_UNAUTHORIZED_EVENT` on HTTP 401 so
  an authenticated provider can clear its session.
- Refresh and cookie behavior are intentionally not implemented because there
  is no approved backend refresh or cookie contract. The mock cannot satisfy
  real refresh/cookie parity until that contract is defined.
- Protected routes control frontend navigation only and are not a substitute
  for backend authentication or authorization.
