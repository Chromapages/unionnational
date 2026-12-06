# Union National Tax

A Next.js tax services website with Sanity CMS, Stripe, and GoHighLevel (GHL) CRM integration.

## Stack

- **Framework**: Next.js 16 (App Router)
- **CMS**: Sanity
- **Payments**: Stripe
- **i18n**: next-intl
- **UI**: React 19, TypeScript, Tailwind 4

## Available Scripts

```bash
npm ci               # Install the locked dependencies
npm run dev          # Start Turbopack development server on port 3000 (.next)
npm run dev:3001     # Start a separate Turbopack preview on port 3001 (.next-3001)
npm run dev:webpack  # Start development server (Webpack)
npm run dev:turbo    # Start development server (Turbopack)
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run test          # Run unit tests
npm run test:coverage # Run tests with coverage report
npm run test:e2e      # Run Playwright end-to-end tests
npm run shop:readiness # Check local Stripe/URL configuration and price map (read only)
```

## Quality Gates

Run these source checks before merging or deploying:

```bash
npm run typecheck        # Generate canonical route types, then check TypeScript
npm run lint              # ESLint
npm run test:coverage     # Unit tests with coverage
npm run build             # Production build
npm audit --audit-level=high  # Security audit
```

`npm run shop:readiness` validates local configuration and the price map without contacting providers. Missing or invalid private payment storage, migration, or authenticated receiver configuration is a failure, not a warning. Routine CI runs this check with synthetic fixtures and `SHOP_READINESS_STATIC=1`, without payment credentials. A passing build, local preview, or configuration check does not verify live lead, email, or payment delivery.

Run `npm run typecheck` to generate fresh canonical route declarations in `.next/types` before checking TypeScript. This command always uses `.next`, even when a preview's `NEXT_DIST_DIR` override is set. Stable framework declarations live in `src/next-types.d.ts`. Preview servers may rewrite the generated `next-env.d.ts` and add their own include paths; those files and `.next-*` outputs are excluded from canonical checking. Existing preview builds do not need to be deleted. After type checking, run `node --test scripts/typecheck-isolation.test.mjs` to verify that canonical declarations are included and preview declarations stay excluded.

On Windows, use an NTFS working folder for builds and Git ownership checks. The verified local copy is `E:\unionnational`; the original F: copy and preview outputs are retained. `scripts/dev-server.mjs` binds to `127.0.0.1`, matching the browser tests and Next's development-origin checks.

CI also runs the synthetic Python Mac connector suite and the SQL permission/job fixture on a disposable PostgreSQL service. `supabase/tests/bootstrap.sql` supplies minimal test-only identity objects, not a real Supabase installation; never apply it to an existing or provider database. The separate browser job builds production code and uses the runner's installed Chrome for core EN/ES security/navigation and protected Contact-draft journeys. No live private-service credentials are supplied to these jobs.

For the same local browser check, first run `npm run build`, then set `PLAYWRIGHT_PRODUCTION=true` and run `node node_modules/@playwright/test/cli.js test src/test/e2e/security-pages.spec.ts src/test/e2e/contact-journey.spec.ts --project=chromium`. Set `PLAYWRIGHT_CHANNEL=chrome` to use an already installed Chrome. Playwright starts and stops the loopback production server; it refuses to reuse a development server in this mode. Without the production flag it uses the isolated development build. Both modes reject hydration errors, including console-only warnings.

Local development uses Turbopack. Concurrent Webpack development navigation reproduced missing next-intl context; `dev:webpack` remains available for diagnostics. Development journeys have a 120-second test budget for on-demand compilation and public CMS reads, and locale/redirect checks wait for the destination document. Production Contact journeys retain their 30-second budget. Localized pages read a per-request CSP nonce, so they render dynamically and do not enumerate `generateStaticParams`; removing that redundant enumeration also avoids Next 16.3.8's concurrent development prerender-manifest read/write race.

Coverage explicitly includes application TypeScript under `src`, including files no test imports. Tests, test fixtures, declarations, configuration files, and type-only directories are excluded. The 80% thresholds remain in place; the former imported-files-only percentages are not comparable to this whole-source measurement.

For an isolated, local video-control check, run `node scripts/video-player-fixture.mjs` and open `http://127.0.0.1:3027`. It renders the actual player without a website route or environment-file loading. Its deliberately absent media tests menu selection and keyboard focus, not media decoding or network playback. Stop it with Ctrl+C.

Public `/readyz` returns only `configuration_ready` (200) or `not_ready` (503), with `Cache-Control: no-store`. It checks configuration, not live provider health. Run the local readiness CLI for detailed payment configuration names; use the operational runbooks for authorized provider verification.

## Environment Variables

Set the variables for the external integrations you use. A read-only local preview can start with the public CMS defaults in `src/lib/config/env.ts`; lead and payment flows require their own configuration.

### GoHighLevel (GHL)

| Variable | Description |
|---|---|
| `GHL_WEBHOOK_URL` | General server-side lead receiver URL |
| `GHL_SCORP_ESTIMATOR_WEBHOOK_URL` | S-Corp estimator webhook URL |
| `GHL_SURVEY_WEBHOOK_URL` | Survey webhook URL |
| `GHL_TAX_ANALYSIS_WEBHOOK_URL` | Tax analysis webhook URL |
| `GHL_APPLICATION_WEBHOOK_URL` | Application webhook URL |
| `GHL_RESTAURANT_APPLICATION_WEBHOOK_URL` | Restaurant application webhook URL |
| `GHL_CONSTRUCTION_CHECKLIST_WEBHOOK_URL` | Construction checklist webhook URL |
| `GHL_CONSTRUCTION_ASSESSMENT_WEBHOOK_URL` | Construction assessment webhook URL |
| `GHL_BLUEPRINT_MORE_INFO_WEBHOOK_URL` | Blueprint information-request webhook URL |

Purchase delivery additionally requires an approved HTTPS receiver, exact hostname allowlist, HMAC secret, and owner-confirmed durable acknowledgement/idempotency contract. Follow [Shop fulfillment recovery](docs/shop-fulfillment-recovery.md) for the exact configuration and verification gates. Do not enable a confirmation flag merely because a local test passes.

### Stripe

| Variable | Description |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `SHOP_PAYMENTS_ENABLED` | Payments stay disabled unless explicitly `true`; enable only after provider and fulfillment verification |
| `SHOP_RECEIPT_SIGNING_SECRET` | Independent server-only receipt signing secret, 32–512 non-whitespace characters; must differ from the webhook secret |
| `SHOP_RECEIPT_SIGNING_SECRET_PREV` | Optional distinct previous receipt secret during rotation |

### Sanity

| Variable | Description |
|---|---|
| `SANITY_AUTH_TOKEN` | Scoped server/admin Sanity API token; never a `NEXT_PUBLIC_` value |
| `SANITY_REVALIDATE_SECRET` | Secret for on-demand revalidation |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | Sanity project ID (public) |
| `NEXT_PUBLIC_SANITY_DATASET` | Sanity dataset name (public) |
| `NEXT_PUBLIC_SANITY_API_VERSION` | Sanity API version (public) |

Set `NEXT_PUBLIC_SANITY_PROJECT_ID=22h4uolq` and `NEXT_PUBLIC_SANITY_DATASET=production` explicitly for the UNT release build. The embedded `/hq` Studio requires an explicit project/dataset and uses Sanity authentication. Before release, the CMS owner must verify intended Studio roles and add the exact approved HTTPS production and separate preview origins in Sanity CORS; allow credentials only for authorized Studio origins. Do not assume a public page read proves browser CORS or Studio write access.

Payment state requires the server-only `SANITY_PAYMENT_PROJECT_ID`, `SANITY_PAYMENT_DATASET` and `SANITY_PAYMENT_AUTH_TOKEN` for the existing private store. Its project does not fall back to the public Sanity configuration. Verify anonymous denial, least-privilege grants, and recovery continuity before setting the private/migration confirmation flags. The [payment runbook](docs/shop-fulfillment-recovery.md) records the required evidence.

### Private client tax intake

`/client-intake` is separate from the public `/en/intake` lead form. It has no chat, marketing analytics, or CRM submission. Invited clients sign in by email code followed by an authenticator or the assigned-account passkey pilot. They can save contact and filing details and upload PDF, JPG, or PNG files (5 MB each, 12 per tax year). Submission makes the case read-only and visible to its assigned preparer. Access expires with the short-lived sign-in session; the portal does not store refresh tokens in the browser.

Set up a dedicated, approved Supabase project and a separate HTTPS portal origin. Apply the intake migrations to that project only. For invitation-only sign-in, disable public and anonymous signups, configure approved SMTP, set email codes to six digits, and use `{{ .Token }}` without a link in the Magic link or OTP template. Use a short Auth access-token lifetime and follow the [launch runbook](docs/client-intake-launch.md) for authenticator and passkey enrollment settings. Create confirmed email accounts for verified clients and preparers through the approved staff process. Assign a case by inserting their Auth UUIDs and the tax year into `client_intake.cases`; clients cannot assign cases themselves. Do not distribute setup keys or ask clients to email documents.

| Portal deployment variable | Purpose |
|---|---|
| `TAX_PORTAL_ORIGIN` | Exact HTTPS portal origin with no path |
| `TAX_PORTAL_SUPABASE_URL` | Dedicated project's HTTPS origin |
| `TAX_PORTAL_SUPABASE_PUBLISHABLE_KEY` | Dedicated project's Auth publishable key |
| `TAX_PORTAL_SUPABASE_SERVICE_ROLE_KEY` | Dedicated project's server-only service-role JWT, never set on the marketing deployment |
| `TAX_PORTAL_CLAMD_PORT` | For scan-on-upload mode: loopback ClamAV port, with updated signatures and encrypted-document and size-limit alerts |
| `TAX_PORTAL_MAC_QUARANTINE` | When `true`, hold files in private storage for the configured Mac instead of scanning on the web host. Requires the Mac worker and filing endpoint to be enabled |
| `TAX_PORTAL_ASSIGNED_PASSKEYS_ENABLED` | Set to `true` for the isolated staff and invitation passkey pilot |
| `TAX_PORTAL_PASSKEY_APPROVER_ID` | Verified Auth UUID of the designated portal approver; use Jason's account only for a live rollout |
| `TAX_PORTAL_TOTP_ENROLLED_BEFORE` | UTC ISO timestamp when new TOTP enrollment was disabled for that pilot; only earlier factors can be used to migrate |
| `TAX_PORTAL_ENABLED` | Set to `true` only in an approved environment after the controls below are ready |
| `TAX_PORTAL_PUBLIC_ORIGIN` | Optional HTTPS `unionnationaltax.com` subdomain on the marketing deployment; publishes the client-intake link on Contact |

Keep the public link unset until synthetic staging verifies email delivery, sign-in and account recovery, cross-case denial, upload limits, scanner failure and rejection, successful submission, and authorized staff access to the verified originals. Verify that deployment ingress restricts requests to the dedicated hostname and portal paths, uses TLS, does not log or capture bodies, rate-limits sign-in and uploads, and does not cache portal responses. Before accepting real data, approve the firm's vendor/access and retention policies, define account recovery and record disposal, and verify backups, monitoring, and recovery in the approved environment.

Apply all pending intake migrations before deploying the current portal code. Final submission sends the details in one transaction. Retrying the same submitted details succeeds without another submission event or Mac job; different details cannot replace a submitted case. Identical file bytes, filename, category, and MIME type count as one document, even when an upload response is lost or the case has reached its file limit.

Hostinger managed Web/Cloud hosting cannot run a persistent loopback ClamAV daemon. Use private holding mode for the UNT Mac trial. Held files are never downloadable in the browser; only the assigned Mac can retrieve them after final submission. See [intake launch status and staff setup](docs/client-intake-launch.md).

### Mac intake connector

The Mac connector pulls explicitly assigned **submitted** cases from `/client-intake/api/jobs` over outbound HTTPS. It verifies and scans the originals, then files them with a private case manifest and local Hermes draft under `<clients root>/<approved client folder>/docs/<tax year>/`. The web app never calls into the Mac. Cases without Mac assignments keep their existing portal download behavior.

1. Apply `supabase/migrations/202612040001_client_intake_mac_jobs.sql` to the dedicated portal project after the base portal migration. For an approved **draft** case only, set `client_intake.cases.mac_worker_id` to the Mac's worker UUID. Submission enqueues it atomically. Previously submitted cases are not backfilled. Clear the assignment to revoke further access to that case; this does not delete any copy already on the Mac.
2. Generate a random 32-byte token encoded as 64 lowercase hexadecimal characters. Store the token only for the Mac worker and put the lowercase SHA-256 digest of its **ASCII hex text** on the portal as `TAX_PORTAL_MAC_TOKEN_SHA256`. Set `TAX_PORTAL_MAC_WORKER_ID` to the assigned UUID and enable `TAX_PORTAL_MAC_ENABLED=true` only for the approved portal deployment. Rotate or remove the token digest to revoke the worker credential. Do not log or capture authorization or lease headers, request or response bodies, or query contents at any layer.
3. Apply the filed-documents migration before releasing the new connector and portal API together. Leave `TAX_PORTAL_MAC_PURGE_ENABLED` unset on production until the synthetic workflow, archive recovery, and Chief of Staff handoff pass on the UNT Mac.
4. On the Mac, set `UNT_INTAKE_VAULT` to the existing restricted clients root. Keep the root, mapped client folders and originals private and outside shared indexing, cloud sync and unapproved backups. Run under the approved macOS account that runs UNT OpenBot. In the root, create an owner-only `clients.json` mapping verified Auth UUIDs to existing client folder names. Install Python 3.10+, ClamAV and signature updates, Poppler and Tesseract with English OCR. Use the worker's secret store or service environment for credentials.

| Connector variable | Purpose |
|---|---|
| `UNT_INTAKE_PORTAL_ORIGIN` | Exact HTTPS origin for the private portal, with no path |
| `UNT_INTAKE_MAC_TOKEN` | The machine token for this Mac only; never a Supabase credential |
| `UNT_INTAKE_VAULT` | Absolute path to the private clients root, with the approved `clients.json` |
| `UNT_INTAKE_HERMES_ORIGIN` | Hermes API on `http://127.0.0.1:8642` by default, or another loopback port |
| `UNT_INTAKE_HERMES_KEY` | Key for the dedicated local Hermes profile |
| `UNT_INTAKE_HERMES_MODEL` | Model/profile selector exposed by that Hermes API; defaults to `hermes-agent` |
| `UNT_INTAKE_OPENBOT_AGENT_ID` | Approved Chief of Staff agent ID on the same Mac's OpenBot |
| `UNT_INTAKE_ACCESS_NOTICES` | Set to `true` to send passkey request references to Chief of Staff during the pilot |

Run `python3 scripts/mac-intake/connector.py --once` to process an approved synthetic job. Run without `--once` to poll continuously. The connector requires a passing local malware scan, then reads and checks the final on-disk copies before confirming filing. Supabase checks the SHA-256 (file fingerprint) and clears the document bytes in the same transaction that records the filing. The portal shows no filing message and no longer offers a download link for that document. The local draft is for preparer review; it does not prove a tax document is complete or correct.

Before real data, verify on the Mac that the dedicated Hermes profile uses local Gemma only, with no cloud fallback, tools, shared client context or unapproved retention. Verify exact copies, failure/retry, revocation and archive recovery. The connector sends a case-reference-only notification to the Chief of Staff through the Mac's loopback OpenBot API. See the [launch runbook](docs/client-intake-launch.md) for setup and delivery checks.

### Application

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_BASE_URL` | Public base URL (e.g., https://unionnationaltax.com) |

### Shared quotas and lead reservations (Upstash Redis) — required for production

| Variable | Description |
|---|---|
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token |
| `RL_WINDOW` | Rate limit window in seconds |
| `RL_MAX` | Max requests per window |
| `ENABLE_UPSTASH` | Set to literal `true` to use Redis quotas in development; production uses configured Redis automatically |
| `LEAD_TRUSTED_IP_HEADER` | Approved proxy identity header; inactive until its overwrite contract is verified |
| `LEAD_PROXY_HEADERS_VERIFIED` | Set to literal `true` only after verifying edge overwrite and direct-origin protection |

Production quotas and durable lead reservations require both Redis settings. Missing configuration or quota storage failure makes affected submissions unavailable (503), rather than bypassing protection. Development can use an in-memory fallback for quotas; it is process-local and cannot prove shared enforcement or durable retry behavior.

Before enabling proxy identity trust, record which edge overwrites the chosen header, strip client-supplied values, and verify whether direct origin access is blocked. Do not set the attestation based only on a passing mock. Apply approved upstream admission/body/deadline controls and test actual shared Redis failures in staging. See [Repository and release controls](docs/operations/repository-release-security.md).

## Architecture

### API Routes

All API routes live under `src/app/api/`. The canonical lead intake route is:

```
POST /api/ghl/intake
```

### Sanity Schemas

Schemas are defined under `src/sanity/schemaTypes/`.

### GHL Integration

CRM contracts are in `src/lib/ghl/`; durable duplicate-safe delivery is in `src/lib/leads/`. Uncertain delivery stays reserved until an authorized operator reconciles receiver evidence.

### Stripe

Stripe logic is in `src/lib/stripe.ts` and `src/lib/shop/`. Webhook idempotency uses revision-guarded `stripeWebhookIdempotency` documents in the separate private operational dataset. Failed or uncertain fulfillment remains recoverable without charging again.

### Observability

`src/lib/observability/` emits bounded redacted structured logs and request metrics to the host log sink. No OpenTelemetry collector is installed. Configure retention, alerts, and recovery ownership on the actual host using the [operations runbook](docs/operations/repository-release-security.md).
