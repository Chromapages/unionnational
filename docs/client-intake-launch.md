# Private intake launch

## Hosting decision

Eric deferred the VPS to a future upgrade on December 6, 2026. The launch target remains the existing Hostinger hosting, with a separate private portal deployment.

The UNT Mac mini is the target for document scanning and filing. In private holding mode, the portal stores uploads in Supabase and blocks browser downloads. The assigned Mac can retrieve them after submission, scan them locally and file them. Keep the public link hidden until this path passes acceptance on Hostinger and the UNT Mac.

## Deployment sequence

1. Apply every pending migration in `supabase/migrations` to the dedicated UNT project, after reviewing a CLI dry run. The Mac queue migration can be installed with the worker disabled; cases without a worker assignment do not enqueue.
2. Configure the separate portal server with the variables listed in the README. Never put the service-role credential on the marketing deployment.
3. Configure invite-only Supabase Auth, six-digit email codes, a code-only email template, approved SMTP, authenticator enrollment/verification, and a short access-token lifetime.
4. Verify scanner rejection/outage, ingress controls and the synthetic client/preparer workflow before setting the marketing site's `TAX_PORTAL_PUBLIC_ORIGIN`.

Use `TAX_PORTAL_MAC_QUARANTINE=true` on the isolated Hostinger portal deployment for the approved synthetic trial. It requires the configured Mac worker and its filing endpoint; it does not require a ClamAV process on Hostinger. Assign the Mac to each draft before accepting uploads. A stopped Mac leaves the bytes private until processing can resume. The default, scan-on-upload mode still requires a loopback ClamAV daemon and is for other approved hosts.

## Staff onboarding

Only authorized staff with project administration access perform these steps:

1. Verify the client's identity and contact email through the firm's approved process. Identify the assigned preparer and tax year.
2. In the dedicated project's Auth user administration, create confirmed email accounts for the verified client and preparer. Use an existing verified account when present. The portal requests codes with `create_user: false`; it never enrolls an unknown email automatically.
3. Record their Auth user UUIDs and create the case in `client_intake.cases` using the SQL editor. Use the verified client UUID, preparer UUID and actual tax year. The `(client_id, tax_year)` uniqueness constraint prevents accidental duplicate cases. Do not assign a Mac worker until that integration has passed its own acceptance checks.
4. Send the approved portal address through the firm's approved invitation process. The client requests an email code and completes the enabled second-factor flow. Use the passkey pilot instructions below when that feature is enabled. Do not send setup keys or request tax documents by email.
5. Preparers see only their assigned submitted cases. Submission is read-only. Recover expired sessions by signing in again. In the legacy flow, verify identity first, revoke active sessions and reset a lost authenticator through approved staff administration.

Do not resolve enrollment problems by enabling public signup, assigning a shared staff login, or placing private details in marketing systems.

## Launch acceptance

- Real SMTP delivery to approved test recipients; valid/invalid/expired email codes.
- Verify the enabled second-factor flow, returning sign-in, expired session and approved recovery.
- Client A cannot read, modify or download Client B's case. A preparer cannot read drafts or another preparer's cases.
- Save/resume, allowed file types, 5 MiB and twelve-file limits, clean/rejected/encrypted files and unavailable scanner.
- Lost upload, submission and refresh responses preserve inputs and recover without duplicate documents, audit events or Mac jobs.
- In private holding mode, direct download links for held files return 404 for both client and preparer. After submission, only the assigned Mac with a current lease can retrieve the bytes. In scan-on-upload mode, verify authorized preparer downloads and audit events.
- HTTPS, dedicated hostname/path restrictions, sign-in/upload rate limits and private no-cache responses. No request bodies, credentials or private query contents in logs.
- Named monitoring and support owner; agreed retention/disposal; successful backup restore in an isolated environment.

Use synthetic data only until these checks pass. SQL fixtures in `supabase/tests` are for disposable local databases, not the production Auth schema.

## Mac filing and Chief of Staff handoff

- On the UNT Mac, verify the exact private clients root, the existing folder for each test account, and the archive's backup and restore. Keep originals outside shared indexing and agent conversation history.
- Create `clients.json` in the private clients root, readable only by its owner. For each approved client, map their Supabase Auth UUID to the exact single folder name under that root. Example (synthetic): `{"bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb":"Example Client"}`. Missing, ambiguous or unsafe mappings stop before download. Originals land under `Example Client/docs/<tax year>/documents/`; the case manifest preserves original names.
- Verify ClamAV on the Mac with clean, encrypted and rejected synthetic inputs and a missing or stale signature database. Scan failures stop before filing or purge. Also test read-only storage and a lost filing response: retries must verify the existing copy and must not need the purged bytes.
- After all document acknowledgements succeed, the connector writes a private handoff receipt and sends a case-reference-only message through [OpenBot's Local scripts API](https://github.com/made-to-fit-ai/OpenBot/blob/main/docs/automation.md). Run under the approved macOS account that runs UNT OpenBot. An OpenBot administrator enables **Permissions → Local scripts** for the Chief of Staff and supplies that agent's exact ID in `UNT_INTAKE_OPENBOT_AGENT_ID`. Read the rotating authorization from OpenBot's default automation directory; use `OPENBOT_AUTOMATION_DIR` only if the Mac uses a different profile.
- If the API is unavailable, the receipt stays in `.intake-handoffs/` and retries use the same message key. OpenBot deduplicates retries for 24 hours; the Chief of Staff should also treat a repeated case reference as a duplicate. A `.sent` receipt means OpenBot queued the message. Do not put files, names, tax details or vault paths in the notification.
- Before enabling purge on production, verify on the Mac that the Chief of Staff receives one notification and that a real restore from the approved archive backup works. Test stale portal download links return 404 after filing. Portal users get no filing announcement. Purge clears live Supabase bytes; existing backups and recovery logs can retain old copies according to their retention.

## Staff and invitation passkey pilot

1. Use an isolated HTTPS portal hostname, separate synthetic Supabase Auth/database, approved SMTP with test recipients, and shared rate limiting. Apply the migrations through `20261206190000_client_intake_assigned_passkeys.sql`. Keep the marketing link hidden. Leave `TAX_PORTAL_ASSIGNED_PASSKEYS_ENABLED` unset in production until acceptance.
2. Seed a synthetic approver account with one verified TOTP factor through the legacy portal. Disable new TOTP enrollment in the staging Auth provider while retaining verification. Set `TAX_PORTAL_TOTP_ENROLLED_BEFORE` to the UTC ISO timestamp of that cutoff. Set `TAX_PORTAL_PASSKEY_APPROVER_ID` to the approver's verified Auth UUID and `TAX_PORTAL_ASSIGNED_PASSKEYS_ENABLED=true`. In production the UUID must be Jason's; email-only self-approval is unavailable. If Jason has no verified legacy factor, resolve his initial enrollment through UNT's authorized project administration before enabling the pilot for his account.
3. Test an invited client and preparer with no authenticator. Each verifies their invitation email code and requests setup. Ask them to keep the session open and read out their request reference when Jason independently verifies them. Jason signs in, freshly verifies his existing authenticator or passkey, and sees the account and reference in **Passkey requests**. He checks in person or calls a number already on file; use approved UNT records if needed. He matches the reference and records the check before approving. Never request email codes, PINs or key material. Approval lasts only for the request's remaining ten-minute window and can be used once in the originating session.
4. Test returning sign-in on a phone and desktop. Both registered staff keys must pass a signed device check before **Switch to passkeys** disables the old authenticator. Keep the spare on a separate device or security key. Test sign-in using the spare and test that invitation email alone cannot list or open assigned cases or download files. Test a cancelled prompt, delayed approval, cross-origin/session denial and expired sessions.
5. Request recovery from a different email-verified session. Jason verifies the person and matches the new reference before approving. Approval disables old assigned passkeys and invalidates earlier assigned portal sessions. The replacement must pass a device check; re-add a spare for staff. Verify old keys and sessions cannot read or submit cases. Jason cannot approve his own recovery: if both his keys are lost, there is no portal recovery until UNT adds a backup approver. Do not schedule cutover without testing the spare. Once a live account has switched, keep the policy enabled; if service must pause, disable the portal instead of reverting migrated users to legacy MFA.
6. On the UNT Mac, enable `UNT_INTAKE_ACCESS_NOTICES=true` in the existing connector only after authorizing the Chief of Staff's Local scripts access. Test a simulated OpenBot outage and confirm that a queued request is acknowledged only after the correct agent accepts it. Have the agent alert Jason through UNT's approved internal channel with the request type and reference; the identity details stay in the portal. The agent has no approval or reset access.

## Self-service draft trial

- The self-service entry point is off by default. Trial it on an isolated staging portal and Auth project with synthetic accounts only. Apply the intake migrations there, set `TAX_PORTAL_SELF_SERVICE_ENABLED=true` and set `TAX_PORTAL_SELF_SERVICE_TAX_YEAR` to the approved four-digit year. Deployment requires the shared rate-limit store. Keep the production Auth project invite-only while validating this slice.
- In the staging Auth project, enable email signup and confirmation, keep anonymous sign-in off, and set a ten-minute email token lifetime. Use an approved mail sender with click tracking disabled and an exact portal Site URL. For both the confirmation and magic-link templates, use `{{ .SiteURL }}/client-intake#intake-token={{ .TokenHash }}` as the link and include the existing six-digit `{{ .Token }}` for invited accounts using code sign-in. Do not use `{{ .ConfirmationURL }}` for the link; following it can consume the token during email preview. A fragment keeps the credential out of server URL logs. The link must be opened in the same browser that requested it, and verification starts only when the client presses Continue.
- Verify both first-time and returning email deliveries, including passive preview, wrong browser, an expired or already-used link, and rate limiting. Email alone can open or resume an empty self-service draft. Require a verified passkey before reading the draft or accepting tax data. First use registers the key and then verifies it; returning clients only verify the saved key. The assigned-account pilot above uses separate passkeys and authorization.
- Use the final HTTPS portal hostname for the live passkey relying party; a key registered on staging cannot unlock production. Test a phone and desktop, replay and wrong-origin rejection, session expiry, and lost-device recovery before launch. Recovery must be handled by authorized staff after checking identity, revoking existing sessions and removing the old credential; there is no email-only reset. The staging database stores the public key, not device PINs or biometrics.
- A self-service draft cannot upload, submit or queue a filing job in this slice. Existing assigned cases retain their original behavior. Do not publish the portal or enable production self-service sign-up until the remaining paid-intake checks are approved.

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
- The public portal link remains hidden pending compatible scanning on the chosen hosting and full acceptance.
