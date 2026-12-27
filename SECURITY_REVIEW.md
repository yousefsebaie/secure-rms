# Security Review — Restaurant Management System (authentication & access control)

This review covers the authentication, session and access-control layer of a
Restaurant Management System (RMS) built as a university team project
(Node.js, Express, SQLite). It documents the weaknesses found in that layer and
the fixes implemented in this repository. No exploit code is included; the aim
is a constructive before/after that shows how each issue was remediated.

Scope: account sign-up and login (customers via phone + one-time passcode, staff
via email + password), session handling and the management/admin endpoints.
Out of scope: the frontend, ordering, payments and reservations.

## Summary of findings

| # | Finding | Severity | Status in this repo |
|---|---------|----------|---------------------|
| 1 | Staff passwords stored in clear text | High | Fixed — bcrypt (cost 12) |
| 2 | Login compares the password in clear text in SQL | High | Fixed — hash + `bcrypt.compare` |
| 3 | OTP check accepts **any** non-empty string | Critical | Fixed — real code, hashed, expiring |
| 4 | Management/admin endpoints have no authentication | Critical | Fixed — JWT + role checks |
| 5 | No server-side session; roles enforced only in the browser | High | Fixed — signed JWT, server-enforced |
| 6 | Role is taken from the registration request body | High | Fixed — role allow-list |
| 7 | No rate limiting on login or OTP endpoints | Medium | Fixed — IP limit + per-code lockout |
| 8 | User/account enumeration through differing responses | Medium | Fixed — uniform responses |
| 9 | No secure HTTP response headers | Low | Fixed — `helmet` |
| 10 | Error responses leak internal messages | Low | Fixed — generic error handler |

## Details and fixes

### 1 & 2 — Clear-text passwords (High)
The original stores the staff password exactly as received
(`INSERT INTO staff_users (... password ...)` with a `// In production, hash this!`
comment) and authenticates with
`SELECT ... WHERE email = ? AND password = ?`. Anyone who reads the database —
a backup, a dump through another bug, or a curious teammate — sees every
password, and users who reuse passwords are exposed elsewhere.

**Fix.** Passwords are hashed with bcrypt at cost 12 on registration
(`src/security/passwords.js`, `src/routes/staff.js`). Login loads the record by
email and verifies with `bcrypt.compare`; the clear-text value is never stored
or compared. Tested in `test/passwords.test.js` and `test/staff-auth.test.js`
(the stored value is asserted to be a bcrypt hash, not the plaintext).

### 3 — OTP accepts any non-empty value (Critical)
The original verifies a one-time passcode with
`if (otp && otp.trim().length > 0)`. Any non-empty string — `"x"` — passes, so
the passcode is not a security control at all: anyone who knows a verified phone
number can log in as that customer.

**Fix.** A six-digit code is generated with a CSPRNG
(`crypto.randomInt`), stored only as a bcrypt hash with a five-minute expiry,
and verified for an exact match (`src/security/otp.js`, `src/routes/auth.js`).
Wrong guesses are counted and the code is locked after five attempts. Covered by
`test/otp.test.js` and `test/otp-flow.test.js`, including a test that the string
`"x"` is now rejected.

### 4 & 5 — Unauthenticated admin endpoints / client-only roles (Critical/High)
Management endpoints (`/api/admin/*`, and the kitchen, waiter and delivery
routes) perform no authentication or authorization check. Login returns a plain
user object with no token, and the role check lives only in the browser
(localStorage), so any client can call these endpoints directly and read revenue
or change any order.

**Fix.** Login issues a signed JWT (`src/security/tokens.js`). An `authenticate`
middleware rejects requests without a valid token, and `requireRole` enforces
the role server-side (`src/middleware/auth.js`, `src/routes/admin.js`). Covered
by `test/access-control.test.js`: no token → 401, wrong role → 403, tampered
token → 401, correct role → 200.

### 6 — Role assigned from the request body (High)
Staff registration reads `role` from the request (`role || 'staff'`), so a
caller can register directly as `manager` or `admin` and gain full access.

**Fix.** Registration accepts only a fixed allow-list of non-privileged roles;
`manager` can never be self-assigned and must be granted out of band
(`src/routes/staff.js`). Asserted in `test/staff-auth.test.js`.

### 7 — No rate limiting (Medium)
Login and OTP endpoints can be called without limit, allowing password and
passcode brute-forcing.

**Fix.** `express-rate-limit` caps requests per IP on the login and OTP
endpoints, and each code additionally locks after five wrong attempts
(`src/middleware/rateLimit.js`). Covered by `test/rate-limit.test.js` and the
lockout test in `test/otp-flow.test.js`.

### 8 — Account enumeration (Medium)
Different responses for known vs unknown accounts (for example a `404 User not
found` on the OTP path) let an attacker learn which phone numbers and emails are
registered.

**Fix.** Login and request-OTP return the same response and status whether or
not the account exists; staff login always runs one bcrypt comparison against a
dummy hash so timing does not reveal existence
(`src/routes/auth.js`, `src/routes/staff.js`). Covered by
`test/otp-flow.test.js` and `test/staff-auth.test.js`.

### 9 & 10 — Missing headers / verbose errors (Low)
No security response headers are set, and handlers return
`res.status(500).json({ error: error.message })`, exposing internal and SQL
error text.

**Fix.** `helmet` sets standard security headers and a central error handler
returns generic messages while logging details server-side (`src/app.js`).

## Notes for reviewers
- This repository reimplements only the auth/access-control layer so each fix is
  isolated and testable; it is not the full RMS.
- `devOtp` is returned by the OTP endpoints **only** when `EXPOSE_OTP=1`, which
  exists so the automated tests can read the generated code. In production the
  code is delivered out of band (SMS) and never returned in the response.
- `JWT_SECRET` must be set to a long random value in any real deployment; the
  server logs a warning when it is missing.
