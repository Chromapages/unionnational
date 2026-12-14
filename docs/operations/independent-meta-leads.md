# Independent Meta Leads

This mode measures the first validated website submission, even when the CRM subsequently rejects it. The website keeps its original delivery screen and retry policy. The delivery ledger stores fingerprints and cannot reconstruct lost answers. Never use a Meta count as a count of saved contacts.

## Release switches

Only change Hostinger with separate release approval. Keep all existing dataset, privacy, consent and page approval gates. No new credentials or dependencies are required.

| META_INDEPENDENT_LEADS | Behavior |
| --- | --- |
| Missing, off or unknown | Existing receipt-based measurement |
| contact | Pilot only on /en/contact and /es/contact |
| all | All 43 reviewed combinations, subject to existing permissions |

Use the pilot before considering all. Do not select all if any form family lacks clearance. There is no intermediate per-family switch. Keep private intake, estimator calculations, bookings and purchases outside this feature. Check current Meta financial restrictions, consent wording in both languages, CRM-side duplicate senders and the pre-existing readiness warning before release.

## What to verify privately

Use the project's supported Node version and locked packages. With build authorization, run npm run build and the private suite, including meta-matrix, meta-independent-claim, delivery and Contact recovery. Exercise the bilingual Contact browser journeys and interrupt CRM responses with local fixtures. Block external traffic. No real submissions.

1. Hold the simulated CRM response. Expect one eligible browser Lead while it is pending. Return empty success, explicit success, timeout and refusal separately. The website must keep its existing result for each.
2. Repeat with tracking unavailable, refused, expired or revoked. Confirm normal CRM delivery and no unauthorized dispatch. Verify spam, invalid forms, conflicting IDs, concurrent claims and operator retries. Test old and new tabs across activation and rollback.
3. Inspect intercepted requests. Expanded events use the site root and omit the referrer. Contact-only SDK events require the canonical Contact context. Never include private data or tracking credentials in evidence.
4. Check English and Spanish on phones and desktop, including keyboard operation, field errors, focus, confirmation, consent and rapid navigation. The browser stops on exit or loss of permission. Do not delay navigation for an event.

## Operations

The claim reuses the existing Redis account and Contact signing key. Confirm atomic GETDEL support and available capacity. Authorization expires after 45 seconds. The browser checks at most five times within an 11-second deadline. Claim budgets are 100 per verified requester and 600 globally per minute, separate from inquiry limits. Delivery starts without waiting for the authorization write. The request joins the bounded write before returning, which can add latency on fast CRM responses.

Aggregate only fixed outcomes from Independent Lead logs. Authorized means a one-time grant was stored. Claimed means the browser obtained permission. Neither proves a processed Meta event. Check actual browser dispatch, Meta processing and CRM persistence separately using authorized evidence. No raw answers, receipt keys, tokens or personal details in reports.

Rollback by switching the mode off and rebuilding. Verify fresh Contact pages in both languages and compare health and readiness to the prior baseline. Pending new claims fail closed. Older tabs may miss a measurement until refreshed. Never replay submissions or backfill events.
