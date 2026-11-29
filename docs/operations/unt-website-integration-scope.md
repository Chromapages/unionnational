# UNT website integration scope

This branch ports reviewed website behavior onto `d38faa088463cdc5ead46c3e74817231cce8fea9`, not the tree or ancestry of `11dd57042f016f1aab3fb732986de759d7eac1b1`. The [published blog snapshot branch](https://github.com/Chromapages/unionnational/tree/content/published-blog-snapshot) is separate and is not a runtime CMS fallback.

| Disposition | Source and destination |
| --- | --- |
| Port | `11dd570`: shared Button and native form controls, specific reviewed consumers, exact Radix Slot/CVA lock entries. No Contentful dependency or unrelated lock upgrades. |
| Port | `f79d062`, `72cd3ca`, and blog/resource callers: text-only blog schema and renderer, locale-aware resource discovery and sitemap, Studio-scoped version metadata. Retain the main empty views and unrelated sitemap entries. |
| Port | `3feac95`, `b362552`, `8cc8165`, `612469d`, `78c8956`, `c0b65b3` and scoped `7d2e6fb` changes: homepage brief, booking return, bilingual navigation, Contact acknowledgement/recovery, inline Contact preferences. Keep main’s homepage CMS validation and reduced-motion logo handling. |
| Port | `d8f1c14` and vetted storefront/service/assessment/resource/review controls: public first-step service chooser, assessment discovery and localization, attributable review handling, public metadata and shared controls. Keep main’s survey delivery/fingerprint contract, payment gates, protected URLs, and pricing fallbacks. |
| Hold | Shop/Blueprint offer eligibility, cart repricing/receipt protocol, private payment state and checkout activation: retain all main behaviors until the [checkout runbook](unt-checkout-reenable-runbook.md) is cleared. Do not import unapproved prices, fulfillment terms or Stripe/live data. |
| Hold | Advisory pricing schema, draft preview, shared pricing/offer migration and related service comparison changes: retain main’s localized empty state and existing tax-prep behavior. Verify approved published inputs before replacing them. |
| Hold | Versioned production health-survey fingerprint migration: preserve live numeric score compatibility. A later change needs review of existing reservations before enabling the new server contract. |
| Hold | IRS sales-letter localization and travel/claims changes, broader analytics/dashboard edits, unpublished translations and CMS import scripts: no approved evidence to expand claims, tracking or publication scope. Keep the existing IRS route/content; keep Sanity as the sole CMS. |

Excluded: local tool/reference trees, backups, generated output, draft editorial material and credential-shaped fixtures. Do not push the checkpoint branch. Before a website push, confirm the connected host branch and rollback artifact, verify exact outgoing objects, and review the remaining holds. Production checkout remains off. Treat the known `/readyz` hold and any synthetic test result separately from actual Hostinger, Redis, GHL and Sanity access.
