# secure-rms

A security-hardened rebuild of the **authentication and access-control layer**
of the DeliciousBites Restaurant Management System (RMS), a university team
project. It takes the auth design of that project and reimplements it with the
controls a production service needs, backed by automated tests.

The point of the repository is a clear **before/after**: the weaknesses in the
original auth layer are documented in [`SECURITY_REVIEW.md`](./SECURITY_REVIEW.md),
and each fix here has a test that proves it works.

> This reimplements only the auth/access-control layer so each fix is small and
> testable. It is not the full RMS, and it contains none of the original app's code.

## What it does

- **Customer auth** — phone number + a six-digit one-time passcode.
- **Staff auth** — email + password, with roles (`staff`, `waiter`, `kitchen`,
  `reception`, `delivery`, `manager`).
- **Management endpoints** — protected by a signed token and a role check.

## Security controls

- **bcrypt** password hashing (cost 12); plaintext is never stored or compared.
- **One-time passcodes** generated with a CSPRNG, stored hashed, expiring after
  five minutes, and locked after five wrong attempts.
- **JWT** sessions with a server-enforced role check on every protected route.
- **Rate limiting** on login and passcode endpoints.
- **No account enumeration** — identical responses whether or not an account
  exists, plus constant-time password comparison.
- **helmet** security headers and a central error handler that never leaks
  internal or SQL error text.
- **Role allow-list** at registration — `manager` can never be self-assigned.

## Tech

Node.js 22 · Express · bcryptjs · jsonwebtoken · express-rate-limit · helmet.
Storage uses Node's built-in `node:sqlite` and the tests use the built-in
`node:test` runner, so the suite runs with no database server and no extra test
tooling.

## Run it

```bash
npm install
JWT_SECRET="$(openssl rand -hex 32)" npm start
# listening on http://localhost:5001
```

With Docker:

```bash
JWT_SECRET="$(openssl rand -hex 32)" docker compose up --build
```

## Test it

```bash
npm test
```

The suite (`test/`) covers password hashing, the passcode lifecycle, staff
login, role-based access control and rate limiting. It also runs in CI on every
push and pull request (`.github/workflows/ci.yml`).

## API

| Method & path | Purpose | Auth |
|---|---|---|
| `POST /api/auth/signup` | Create a customer, send a passcode | none |
| `POST /api/auth/login/request-otp` | Send a passcode to an existing customer | none |
| `POST /api/auth/login/verify-otp` | Verify the passcode, return a token | none |
| `POST /api/staff/register` | Create a staff account | none |
| `POST /api/staff/login` | Staff login, return a token | none |
| `GET /api/admin/revenue` | Revenue summary | manager |
| `GET /api/admin/orders` | Orders list | manager, kitchen, waiter |

Send the token as `Authorization: Bearer <token>` on protected routes.

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `JWT_SECRET` | insecure dev value (warns) | **Set a long random value in production.** |
| `PORT` | `5001` | |
| `DB_PATH` | `./data/app.db` | Use `:memory:` for an ephemeral run. |
| `RATE_LIMIT_MAX` | `10` | Requests per window on auth endpoints. |
| `EXPOSE_OTP` | unset | **Test/dev only.** Returns the passcode in the response so tests can read it. Never enable in production. |

## About this project

The original RMS was built by a team for a university software-engineering
course. This hardening and review are my own work, created to practise secure
code review and remediation. It credits no teammates by name and reproduces none
of the original source. If the original authors prefer it not be published,
it will stay private.

## License

MIT — see [`LICENSE`](./LICENSE).
