# Wish Letter 💌
## A Thousand Wishes, Just for Afsana.

A single-recipient application: anyone can submit a wish; only the provisioned Afsana administrator can read the private inbox. No registration, AI, replies, other recipients, or social network.

## Status

Prepared for Vercel and GitHub, but not yet run end to end or deployed. Let the GitHub CI pass and test the live site before sharing it. The browser tests (npm run test:ui) are not part of CI.

## 1. Prerequisites and installation

Use Node.js 22 and a dedicated Supabase project. The application serves frontend and backend from the same origin. You do not need a Supabase anon key, service-role key, or AI key.

    cd wish-letter
    npm install
    cp .env.example .env
    mkdir -p certs

On Windows, copy .env.example to .env using your editor or file manager. npm install creates package-lock.json: review and commit that lockfile. Subsequent installations and deployments should use npm ci. Dependency ranges are not a statement that these are the newest available versions; review security updates before release.

Generate THREE independent secrets: SESSION_SECRET, RATE_LIMIT_SECRET and APP_DB_PASSWORD.

    node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

Run this separately for each secret. Keep all secrets outside Git. Use a password manager for a separate, unique 16–128 character Afsana password. Do not reuse a password from an earlier prompt or put passwords in frontend JavaScript.

## 2. Supabase PostgreSQL setup

Create a dedicated project and save its database password privately. In the project's Connect panel, copy either the direct connection string (when your network supports its address family) or the Session pooler connection string. Prefer the session pooler for IPv4-only hosts. Do not use a frontend Supabase API key as a Postgres password.

Download the project's database SSL root certificate from database settings and save it as certs/prod-ca.crt. Set DATABASE_SSL=true and DB_CA_FILE=./certs/prod-ca.crt. For hosting, use a secret file path or DB_CA_PEM containing the complete PEM, and leave DB_CA_FILE empty. TLS certificate verification is enabled; do not change rejectUnauthorized to false. Remove sslmode/sslrootcert/etc. URL parameters, because TLS is explicitly configured by the driver.

Set OWNER_DATABASE_URL to the owner connection copied from Supabase. This is for provisioning only. Set APP_DB_PASSWORD to the random database-role password generated above.

    npm run migrate

This creates the wish_letter schema, migrations table, restricted wish_letter_app login role, wishes, admin_users, sessions, rate limits, submission keys, constraints, indexes and row-level policies. It is migration-tracked and safe to rerun; rerunning also resets the application role password to APP_DB_PASSWORD.

Set DATABASE_URL to a connection for that new role:

Direct connection shape:

    postgresql://wish_letter_app:URL_ENCODED_APP_DB_PASSWORD@db.PROJECT_REF.supabase.co:5432/postgres

Session pooler connection shape (retain the host from your project's Connect panel):

    postgresql://wish_letter_app.PROJECT_REF:URL_ENCODED_APP_DB_PASSWORD@YOUR_SESSION_POOLER_HOST:5432/postgres

Encode special characters in the password with URL percent encoding. The randomly generated hex password above needs no special encoding. For local use, take the direct or session connection; on Vercel use the transaction pooler (section 8). Copy your actual connection details instead of inventing a host.

Keep wish_letter OUT of Supabase Data API exposed schemas. Do not grant anon or authenticated access to it. Consider disabling the Data API if no other project functionality needs it. Use Supabase network restrictions where compatible with your host's outbound network.

The runtime role must be wish_letter_app with no superuser/BYPASSRLS privileges and must not own application tables. The server refuses to start under postgres or another role. Use a fresh project so the custom role has no inherited privileges from unrelated applications.

For a local PostgreSQL-only test instance, DATABASE_SSL=false is accepted only outside production. Supabase connections should use verified TLS in every environment.

## 3. Provision Afsana — no public registration

Set ADMIN_INITIAL_PASSWORD in your local private .env, or inject it into the provisioning process from a password manager. Never put it in a shell command that will be saved in history. Username is fixed to afsana; a database CHECK and UNIQUE constraint permit only one administrator.

    npm run admin:setup

The script stores only an Argon2id hash and revokes all sessions. Remove ADMIN_INITIAL_PASSWORD from .env after setup. OWNER_DATABASE_URL and APP_DB_PASSWORD are not required by the running web server and must not be deployed on it.

Password reset is intentionally an operator-only action: supply OWNER_DATABASE_URL and a new ADMIN_INITIAL_PASSWORD to this script, rerun it, then remove those secrets. There is no insecure public password-reset endpoint or default password.

## 4. Run locally

Set APP_ORIGIN=http://localhost:3000, PORT=3000, NODE_ENV=development and TRUST_PROXY=false. Origin must exactly match the browser URL, with no path. Do not mix localhost and 127.0.0.1.

    npm run check
    npm run dev

Local development address after the process successfully starts:

    http://localhost:3000

Pages:

    /                 Homepage; approved-public count only
    /send             Write a wish to Afsana
    /wishes           Explicitly approved, consented wishes
    /admin/login      Afsana login
    /admin            Authenticated inbox
    /privacy          Plain-language privacy notice
    /healthz          Database-backed health check

The source is directly readable. No frontend compilation is required. A disabled submit button during a network request prevents double-click delivery. The same random idempotency key is retained for retries of unchanged content in that page, and a transactional database record prevents duplicate delivery for 24 hours. Reloading the page or changing the content creates a new submission; intentionally identical wishes are not globally blocked.

## 5. Implemented behavior

- Required name and message; 80/5,000 UTF-16-unit client/server maximums. PostgreSQL also has character-length constraints. English and Bangla stay exactly as written after outer whitespace trimming.
- Seven wish categories; category selection, live character count, real server success/failure states.
- Wishes remain stored until Afsana deletes them. Session/rate/idempotency housekeeping NEVER deletes wishes.
- No public wish ID is returned on submission. No public private-count endpoint.
- Total, unread and read stats; 20-item inbox pagination; exact category/read/public filters; search by sender or message; date range; newest/oldest ordering.
- Reading dialog with full text, read/unread actions, confirmation before delete, approval and removal from public display.
- Dates are stored as timestamptz. Cards render in the viewer's local timezone; dashboard date filters are explicitly UTC calendar dates.
- Optional sender permission is unchecked by default. Afsana can publish only consented wishes; permission alone never publishes. Full wish/name disclosure is confirmed before approval.
- Public pages show 12 approved wishes per page and no read statuses or private identifiers. A public count includes only approved, consented wishes.
- All untrusted text uses textContent, never innerHTML. HTML-shaped input is harmless text, not rendered markup. Browser scripts/styles are self-hosted.
- Reduced-motion support, keyboard focus states, semantic labels, responsive bottom navigation and no external font/image/CDN dependencies.

## 6. Security model and important boundaries

The browser does not connect directly to Supabase. Express authenticates and authorizes every private data route. PostgreSQL sessions contain a signed-cookie session ID reference, CSRF token and authenticated administrator identity; cookies are HttpOnly, SameSite=Lax, and Secure with a __Host- prefix in production. Sessions rotate at login, expire after 30 minutes of inactivity and have an eight-hour authentication lifetime. Password reset revokes all sessions.

Every unsafe API request must have the configured Origin, application/json content type and a constant-time-checked session CSRF token. There is no wildcard CORS policy. CSP blocks inline scripts and embedding; Helmet adds defensive headers. Queries are parameterized; sort direction comes from a strict allowlist. Input bodies are capped and validated; extra submission fields are rejected.

Rate limits are shared PostgreSQL fixed-window counters: 240 API requests/IP/minute; 8 wish attempts/IP/15 minutes; 8 login attempts/IP/15 minutes; 50 login attempts for the single account/hour. These are starting configuration choices, not guaranteed bot protection. Shared networks can hit limits. The global account limit can also be exhausted by an attacker, temporarily delaying legitimate logins. For a public high-traffic launch add edge abuse controls/challenges, alerting and operational review rather than just raising the limits. If the database is down, submissions/authentication fail closed.

IP-derived rate keys are HMAC hashes. They expire; expired rate records are swept roughly every 15 minutes after they are an hour old. Submission hashes are swept after 24 hours; expired sessions are pruned by the session store. Database-side process scheduling is useful if you later use an environment that sleeps. Application logs omit messages, passwords and database connection strings; review your hosting provider's request logs separately.

RLS defaults the runtime connection to approved-public reads and private insert-only submission. Authenticated server transactions set a transaction-local administrator ID to access private wishes; the setting is cleared on commit/rollback. Policies protect against a forgotten SQL WHERE condition, but a compromised trusted server/database credential can set that context. RLS is defense in depth, not protection against a fully compromised backend. The runtime can access session records and password hashes because it operates authentication. Never give its credential to a browser.

This is NOT end-to-end encrypted. The app and database operators can technically access stored wishes. Protect infrastructure credentials, use verified TLS, backups and restricted operator access. Sender names are unverified. The privacy notice is a product disclosure, not a jurisdiction-specific legal compliance certification. Before launch, confirm the operator's contact/retention obligations for your audience.

## 7. Automated tests — run only on an isolated test project

Create a SECOND dedicated Supabase project/database; migrate and provision Afsana there. Point .env at that test project, set WISH_TEST_DATABASE=1, set TEST_ADMIN_PASSWORD to its provisioned password, and use NODE_ENV=development. Tests include mutations and rate-limit cleanup. Never set the test flag against production.

    npm run check
    npm test
    npx playwright install chromium webkit
    npm run test:ui

API tests exercise validation, origin/CSRF checks, persisted submission, idempotency, default-private visibility, PostgreSQL RLS, correct/incorrect passwords, session rotation, authorization, searching, filters, read/unread, approval, unsharing, blocked publication without consent, deletion, logout and login throttling.

Browser tests launch the actual local server and use the real configured test database. They cover Chromium and WebKit at widths 360, 375, 390, 430, 768 and 1280, mobile navigation, required-field validation, live wish submission, login, safe rendering of HTML-like text and Bangla, moderation, deletion and logout. They check layout overflow; they do not substitute for real iPhone/Android device testing or an accessibility audit. Failed tests can leave synthetic wishes; clean those up in the isolated test project. Playwright traces may include test credentials/messages: treat reports as sensitive and never publish them.

Manual release checklist:

1. Start with an empty isolated database; register no public account (there is no registration).
2. Submit a private wish in a separate browser, then confirm only Afsana can read it.
3. Inspect public API responses, page source and a logged-out /admin request for leaks.
4. Approve a consented wish, verify public visibility, unshare it and verify fresh public responses omit it.
5. Verify localhost versus production Secure-cookie behavior, CSRF rejection and rate limiting.
6. Try long messages, Bangla text, emoji, a whitespace-only form, server errors and repeated submission clicks.
7. Check real 360/375/390/430px phones, tablet, desktop, keyboard-only and reduced-motion mode.
8. Verify private responses are Cache-Control: no-store, check proxy trust against actual host topology, and verify no CDN caches /api or /admin.
9. Verify backups and restore procedure. Inspect access grants and role memberships in Supabase.
10. Run npm audit --omit=dev, update dependencies deliberately, commit lockfile and rerun all tests.

No test results are included because these tests have not been executed here.

## 8. Deploy: GitHub + Vercel + Supabase

Do sections 1-3 first, on your computer, so the production database is migrated and Afsana exists.

### Push to GitHub (from inside this folder)

Create an empty PRIVATE repository on github.com, then:

    git init -b main
    git add .
    git status          # .env and certs/ must NOT be listed
    git commit -m "Wish Letter"
    git remote add origin https://github.com/YOUR_NAME/wish-letter.git
    git push -u origin main

The CI workflow then runs the syntax check and API tests against a temporary PostgreSQL. Check the Actions tab and wait for it to pass.
After running npm install locally, commit package-lock.json too.

### Import into Vercel

1. Vercel > Add New > Project > import the repository. Leave build and output settings at their defaults.
2. Add these environment variables for Production:

| Name | Value |
| --- | --- |
| DATABASE_URL | Supabase Transaction pooler string (port 6543), user wish_letter_app.PROJECT_REF with APP_DB_PASSWORD |
| DATABASE_SSL | true |
| DB_CA_PEM | full text of the Supabase CA certificate, including BEGIN and END lines |
| SESSION_SECRET | random, 48+ characters |
| RATE_LIMIT_SECRET | a different random value, 48+ characters |
| APP_ORIGIN | your exact production URL, e.g. https://wish-letter.vercel.app |

Do not set DB_CA_FILE, TRUST_PROXY, OWNER_DATABASE_URL, APP_DB_PASSWORD or any admin password on Vercel.

3. Deploy. If the final domain differs from APP_ORIGIN, correct it and redeploy.
4. Open /healthz (should show ok), send a test wish, sign in at /admin/login, then delete the test wish.
5. Check that /dashboard.html redirects to the login page when signed out.

Sending and login work only on the APP_ORIGIN domain, not on preview URLs. Do not give preview deployments the production database.
If you see "temporarily unavailable", read the Vercel runtime logs for the "Startup failed" line.

## 9. Source map

- public/: stylesheet, frontend JavaScript and icon (served by the Vercel CDN).
- server/views.js: all HTML pages, served through Express.
- index.js: Vercel entry point.
- server/app.js: Express composition, sessions, security headers, page guards and error handling.
- server/routes/api.js: validated delivery, login/logout, private dashboard and public approval APIs.
- server/middleware/security.js: CSRF, database-backed limits and administrator guard.
- server/database/pool.js: verified TLS pool and transaction-local RLS scope.
- database/migrations/: tracked relational schema, grants, constraints and policies.
- scripts/: migration, administrator provisioning/reset and syntax checks.
- tests/: real-database integration tests and browser tests.

## 10. Official implementation references

Express production security: https://expressjs.com/en/advanced/best-practice-security/
Express sessions: https://expressjs.com/en/resources/middleware/session/
Postgres session store: https://github.com/voxpelli/node-connect-pg-simple
Supabase connections: https://supabase.com/docs/guides/database/connecting-to-postgres
Supabase roles: https://supabase.com/docs/guides/database/postgres/roles
Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
node-postgres TLS: https://node-postgres.com/features/ssl
node-postgres queries: https://node-postgres.com/features/queries
node-postgres transactions: https://node-postgres.com/features/transactions
Express on Vercel: https://vercel.com/docs/frameworks/backend/express
