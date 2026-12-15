# Independent Meta Leads

This mode measures the first validated website submission, even when the CRM subsequently rejects it. The website keeps its original delivery screen and retry policy. The delivery ledger stores fingerprints and cannot reconstruct lost answers. Never use a Meta count as a count of saved contacts.

## Release switches

Only change Hostinger with separate release approval. Keep all existing dataset, privacy, consent and page approval gates. No new credentials or dependencies are required.

| META_INDEPENDENT_LEADS | Behavior |
| --- | --- |
| Missing, off or unknown | Existing receipt-based measurement |
| contact | Pilot only on /en/contact and /es/contact |
| selected | Contact pilot plus individually approved paths in META_INDEPENDENT_PATHS |
| all | All 43 reviewed combinations, subject to existing permissions |

Use the pilot before considering expansion. Do not select all if any form family lacks clearance. Keep private intake, estimator calculations, bookings and purchases outside this feature. Check current Meta financial restrictions, consent wording in both languages, CRM-side duplicate senders and the pre-existing readiness warning before release.

## Staged release

Deploy the code with the current contact setting unchanged. The website must have one confirmed sender per Lead. The expanded browser pixel has no shared event ID for matching a second server event. Do not assume the website's one-time claim suppresses sends by other systems.

After separate approval, set META_INDEPENDENT_LEADS to selected and META_INDEPENDENT_PATHS to a comma-separated list of exact approved public paths. For example, `/en/intake,/es/intake` selects just those two additional pages. Each language requires its own entry. Contact stays on independently. Do not include Contact, full URLs, wildcards, query strings or private data. Unselected forms keep their current receipt requirement.

The selectable list covers 27 candidates on the general route. This is a technical limit, not evidence of delivery or clearance. Both applications, both surveys, the nested construction profitability assessment and both blueprint actions are excluded in both languages pending destination verification. Never substitute the general route for a missing destination. A missing, duplicate or unsupported entry keeps the entire selection on Contact only. The server checks current eligibility again when a claim is redeemed.

After rebuild, confirm the exact selected paths on fresh pages, verify unselected pages still require receipts, and compare health and readiness with baseline. Confirm an authorized event is processed exactly once before adding another path. Revert the mode to contact and rebuild to stop expansion without disabling the pilot.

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
