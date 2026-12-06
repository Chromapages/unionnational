# Private intake launch

## Deployment sequence

1. Apply every pending migration in `supabase/migrations` to the dedicated UNT project, after reviewing a CLI dry run. The Mac queue migration can be installed with the worker disabled; cases without a worker assignment do not enqueue.
2. Configure the separate portal server with the variables listed in the README. Never put the service-role credential on the marketing deployment.
3. Configure invite-only Supabase Auth, six-digit email codes, a code-only email template, approved SMTP, authenticator enrollment/verification, and a short access-token lifetime.
4. Verify scanner rejection/outage, ingress controls and the synthetic client/preparer workflow before setting the marketing site's `TAX_PORTAL_PUBLIC_ORIGIN`.

The portal needs a persistent ClamAV daemon on loopback with signature updates, encrypted-document rejection, limit alerts and stream limits covering 5 MiB. Hostinger managed Web/Cloud apps cannot run extra services or listen on custom ports ([provider limits](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/)). An approved VPS or equivalent host is required for the current implementation.

## Staff onboarding

Only authorized staff with project administration access perform these steps:

1. Verify the client's identity and contact email through the firm's approved process. Identify the assigned preparer and tax year.
2. In the dedicated project's Auth user administration, create confirmed email accounts for the verified client and preparer. Use an existing verified account when present. The portal requests codes with `create_user: false`; it never enrolls an unknown email automatically.
3. Record their Auth user UUIDs and create the case in `client_intake.cases` using the SQL editor. Use the verified client UUID, preparer UUID and actual tax year. The `(client_id, tax_year)` uniqueness constraint prevents accidental duplicate cases. Do not assign a Mac worker until that integration has passed its own acceptance checks.
4. Send the approved portal address through the firm's approved invitation process. The client requests an email code, sets up their own authenticator and opens the assigned draft. Do not send setup keys or request tax documents by email.
5. Preparers see only their assigned submitted cases. Submission is read-only. Recover expired sessions by signing in again. For lost authenticators, verify identity first, revoke active sessions and reset the factor through approved staff administration.

Do not resolve enrollment problems by enabling public signup, assigning a shared staff login, or placing private details in marketing systems.

## Launch acceptance

- Real SMTP delivery to approved test recipients; valid/invalid/expired email codes.
- First authenticator setup, returning sign-in, expired session and approved recovery.
- Client A cannot read, modify or download Client B's case. A preparer cannot read drafts or another preparer's cases.
- Save/resume, allowed file types, 5 MiB and twelve-file limits, clean/rejected/encrypted files and unavailable scanner.
- Lost upload, submission and refresh responses preserve inputs and recover without duplicate documents, audit events or Mac jobs.
- Assigned preparer download matches the original bytes and records the access event.
- HTTPS, dedicated hostname/path restrictions, sign-in/upload rate limits and private no-cache responses. No request bodies, credentials or private query contents in logs.
- Named monitoring and support owner; agreed retention/disposal; successful backup restore in an isolated environment.

Use synthetic data only until these checks pass. SQL fixtures in `supabase/tests` are for disposable local databases, not the production Auth schema.

## Verification on December 6, 2026

- Dedicated project: `szyulovricnvlkmccurn`; initial inspection found no application tables and no Auth users.
- All four migrations applied and recorded. The four private tables have row-level security enabled; all twelve portal RPCs deny `anon` and `authenticated` execution and allow only the server role. Actual Data API checks confirmed server access and anonymous denial.
- Supabase security, performance and health checks completed with no warning-or-higher findings after restricting the platform's default RLS event-trigger function.
- Auth settings changed and read back: public signup disabled, anonymous signup disabled, email confirmation required, six-digit codes valid for ten minutes, fifteen-minute access tokens, authenticator enrollment and verification enabled.
- SMTP was absent. Code-only email template and delivery remain pending SMTP setup.
- Hostinger account showed managed Cloud hosting, an expired KVM 2 VPS, and a failed Cloud hosting renewal. No purchase or renewal was made.
- Supabase returned zero backups and point-in-time recovery disabled. An approved backup and tested restore procedure is still required.
- Local verification: 103 portal tests, targeted lint, project typecheck and production build passed. The build used the current public Sanity configuration (`22h4uolq`, `production`); an initial build without that configuration hit the retired fallback project's billing block.
- Disposable native PostgreSQL fixtures passed: permissions, cross-case denial, file limits, immutable submission, Mac leases and duplicate-response recovery. Separate concurrent connections confirmed one document, one submission event and one Mac job for simultaneous identical requests.
- No live invitation, SMTP delivery, real authenticator enrollment, scanner service or production client/preparer journey has been verified.
- The public portal link remains hidden pending a compatible server and full acceptance.
