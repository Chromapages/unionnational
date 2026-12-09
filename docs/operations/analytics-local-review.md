# UNT analytics: local review and activation gates

Eric authorized local implementation and synthetic fixtures. Staff sign-in is deferred; the production guard stays closed. Conservative exclusions are approved for fixtures only. No credentials, dependencies, provider/privacy settings, commits, pushes or deployments were changed.

## Phase results and success criteria

| Phase | Local result | Remaining gate |
| --- | --- | --- |
| Baseline | `main`, HEAD `7301488f962bafa1791762e4fe4140fe3a37abd9`; 46 pre-existing dirty/untracked source hashes preserved. Integration copies saved in `.omx/analytics-implementation-baseline/`. | Preserve unrelated service/security work throughout release. |
| Privacy | Positive candidate registry contains About/Team only. Unknown pages, queries, fragments, campaigns and events are rejected. | Owner approval for live registry. Homepage, Services, tax-resolution, contact, booking, intake, assessments, payments, Studio and dashboard remain excluded. |
| Tracking | Disabled by default, separate purpose consent, fixed sanitized context, manual views and reviewed CTA bridge. | Live privacy/provider acceptance and Google test-property verification. Legacy bundled consent never grants GA4 consent. |
| Conversions | Explicitly unavailable. | Authenticated completion evidence and approved definitions; clicks/readiness are not leads/bookings or a same-user funnel. |
| Staff access | Production guard always returns `auth_not_configured`. | Approved maintained identity integration, membership and revocation/session policy; no fake cookie/header identity. |
| Reporting | Fixed templates, bounded dates, property-timezone validation, auth before cache/delivery, quota/cache/deadline contracts tested through injected transports. | Production Google token/property and shared quota adapters deliberately unwired. No credentials read or live Google report fetched. |
| Dashboard | UNT tokens/components; accessible chart plus table, metadata and honest availability states. | `/analytics` has no reports. Fixture preview requires development, explicit flag and loopback Host; production preview is 404. |
| Release/rollout | Local evidence and rollback instructions. | Hosting validation, live native-GA comparison, credentials/provider/privacy work, push and deployment require separate authorization. |

## Review locally

Preview: `http://localhost:3458/analytics/preview`. All values and dates are invented and labeled. The availability selector exercises ready, empty, unconfigured, unavailable and stale reports; date controls regenerate fixtures without fetching data.

To recreate it, set `ANALYTICS_FIXTURE_PREVIEW=true` and `GA4_TRACKING_ENABLED=false` only in a child development process, then run `node scripts/dev-server.mjs 3458 .next-analytics-fixture`. Do not edit environment files or use preview gating as staff authentication.

## Changed files

| Responsibility | Files |
| --- | --- |
| Contracts, fixtures, privacy | `src/lib/analytics/reporting.ts`, `fixtures.ts`, `page-policy.ts`, `attribution.ts`, `events.ts`, `ga4-consent.ts`; paired tests except fixtures, covered by dashboard tests. |
| Collection runtime | `src/lib/analytics/ga4-config.ts`, `ga4-controller.ts`, `ga4-client.ts`, configuration/controller tests; `src/components/analytics/Ga4Tracking.tsx`, `Ga4Boundary.tsx`, `Ga4Tracking.test.tsx`. |
| Reporting/access | `src/lib/auth/analytics-access.ts` and test; `src/lib/analytics/server/cache.ts`, `reports.ts`, `ga4-client.ts`, `quota.ts`, `service.ts`, quota/service tests; `src/app/api/analytics/report/route.ts` and test. |
| Dashboard | `src/components/analytics/dashboard/AnalyticsDashboard.tsx`, `AnalyticsDashboard.test.tsx`, `FixtureDashboard.tsx`; `src/app/analytics/layout.tsx`, `page.tsx`, `preview/page.tsx`, `preview/page.test.tsx`. |
| Existing integrations | `src/app/[locale]/layout.tsx`, `src/proxy.ts`, `src/proxy.test.ts`, `src/lib/analytics/bookingFunnel.ts`, `footerInteractions.ts`. Existing public vendors and operational queues preserve their behavior. |
| Review artifacts | `unt-analytics-implementation.md`, this document, baseline copies and `.omx/logs/analytics/` evidence. |

## Verification

| Check | Evidence / limitation |
| --- | --- |
| Full coverage | 159 files, 1,286 tests passed before final review fixes. Statements 89.65%, branches 83.71%, functions 86.26%, lines 91.32%. `coverage.log`. |
| Integration recheck | 18 files, 186 tests passed after consent/CTA regressions were added. Final task-deferred navigation check: six tracking tests passed. `tests-final.log`, `review-regressions.log`. |
| Types/lint | TypeScript passed. Repository lint: zero errors, 226 existing warnings. Scoped analytics lint: zero errors, one existing unused layout import warning. `typecheck-final.log`, `lint-repository.log`, `lint-final.log`. |
| Build | Production build passed; repeat after final navigation fix recorded in `build-final.log`. No dependencies installed. |
| Compiled HTTP | `/analytics`: no reports, access unconfigured, noindex. API: 503 `auth_not_configured` despite forged staff cookie/header or property query. Production preview: 404 even with preview flag. Localized alias: 307 to isolated dashboard. Public About: no GA4 loader. Analytics responses private/no-store. `production-checks.json`. |
| Browser | Contained at 320/390/768/1440px; one H1/main; controls >=44px, disclosure 48px; visible keyboard outline, Enter expands daily values; reversed dates announce errors; missing data never becomes zero. |
| Contrast | Computed site CSS + WCAG relative-luminance calculation: observed text >=7.76:1, chart gold 5.30:1 and green 14.56:1 against white, input border 6.65:1. Dedicated token/contrast services unavailable; local evidence is not formal certification. |
| Resources/review | Preview inventory: 95 local assets, no external assets/scripts. Independent review caught expiry and click-order issues; fixes have regression checks. SVG title changed to one string, and a fresh load did not reproduce its hydration error. Browser extension errors are external to the app. |

Screenshots: `.omx/logs/analytics/mobile-390.png` and `desktop-1440.png`. No visual-match score: no dashboard reference image was provided. No formal screen-reader or live Google session was run. Browser interactions and HTTP checks cover local end-to-end behavior; no additional Playwright suite was added.

## Owner decisions before live work

1. **Identity:** provider, staff membership, MFA/session requirements and revocation. Guard remains closed until implemented and reviewed.
2. **Privacy:** pages/events/campaigns, purposes, notice, retention, consent expiry and cookie withdrawal/deletion. The current 180-day choice lifetime is a fixture proposal. Withdrawal stops collection and replaces the document; existing Google cookies are not claimed to be removed. If all browser persistence fails, only the current document can reliably stay paused; the UI reports this without automatic reload.
3. **Google:** fixed property/measurement IDs, verified timezone/collection start, readonly identity, enhanced-measurement/history settings, endpoint/CSP and vendor coexistence review. Manual views require `send_page_view:false` plus independently disabling automatic history-based views in administration.
4. **Infrastructure/reporting:** host runtime and shared quota storage; native GA4 comparison and definitions. Live adapter currently returns one period; missing prior-period comparisons are labeled unavailable. Authenticated dashboard fetching and live comparison wiring are deferred activation work.
5. **Legacy debt:** existing marketing/chat policy does not exclude homepage/Services tax-resolution content. New GA4 registry excludes it; legacy policy was preserved. Resolve coexistence before live activation.

Client activation requires all four flags true: `GA4_TRACKING_ENABLED`, `GA4_PRIVACY_APPROVED`, `GA4_PROPERTY_SETTINGS_CONFIRMED`, `GA4_VENDOR_REVIEW_APPROVED`, plus valid measurement ID, approved origin, page keys and campaigns. None were enabled. Flags alone do not configure staff auth/reporting.

References: [manual views](https://developers.google.com/analytics/devguides/collection/ga4/views), [consent](https://developers.google.com/tag-platform/security/guides/consent), [custom layer](https://developers.google.com/tag-platform/tag-manager/datalayer), [disable control](https://developers.google.com/tag-platform/security/guides/privacy).

## Meta Pixel release and activation

The browser's default-on Meta preference does not activate collection by itself. Keep `META_TRACKING_ENABLED` unset or `false` until the release gates are satisfied. Before activation, verify that both live privacy notices show the current Meta disclosure, confirm the existing dataset's automatic events and matching settings, and record the approved origin, routes and published content. The bilingual policy files are source fallbacks: published Sanity content can take precedence, so a source edit does not establish what the live notice says or publish a CMS update.

Activation requires `META_TRACKING_ENABLED`, `META_PRIVACY_APPROVED`, and `META_PROVIDER_SETTINGS_CONFIRMED` all set to `true`, plus the decimal `META_PIXEL_ID`, exact HTTPS `META_APPROVED_ORIGIN`, and comma-separated exact localized paths in `META_APPROVED_PAGE_KEYS`. Supply reviewed CMS digests in `META_APPROVED_CONTENT_DIGESTS`, keyed by path. Leave `META_APPROVED_CAMPAIGNS` and `META_APPROVED_REFERRER_ORIGINS` empty unless the exact values are approved. Changes to reviewed CMS content invalidate its previous digest.

Meta measurement is enabled by default only on already-approved public pages when browser preference storage is readable and contains no saved choice. This `default` state is not affirmative consent; `granted` represents an explicit enabled choice. The cookie banner appears for undecided optional analytics and chat only. Enabling those tools does not change the Meta choice; selecting **Essential Only** still opts out of configured Meta measurement too. The Meta disclosure and separate controls are in the footer's **Privacy preferences**, which offers to enable Meta only when measurement is off. A saved opt-out stays off until the visitor re-enables measurement or clears the storage containing the choice; denials do not expire. An explicit enabled choice expires after 180 days, after which measurement stays paused until renewed. Unreadable storage and malformed or expired grants stay paused rather than reverting to the default. If an opt-out cannot be persisted, the current document stays paused and the UI reports the choice as unsaved unless a session denial fence was verified; a session-only fence lasts only while that session storage remains.

Meta sends only `PageView` on eligible approved public pages. Add `/en,/es,/en/contact,/es/contact,/en/book,/es/book` to `META_APPROVED_PAGE_KEYS` after verifying the updated live disclosure in both languages. These routes use an image request with the canonical page URL, without the Meta SDK, URL parameters, fragments, or referrer. They do not need CMS digests. The SDK still requires existing content, campaign, and referrer approvals on other eligible pages and is discarded before navigating to these six routes. Tax and financial forms, assessments, estimators, cart, checkout, payment, receipts, and private flows do not qualify. Visitors can open Privacy preferences and select **Keep Meta measurement off** (**Mantener desactivada la medición de Meta** in Spanish).

Run `node scripts/test-shop-privacy.mjs --meta-pixel=disabled` and `node scripts/test-shop-privacy.mjs --meta-pixel=enabled` for isolated browser verification. The fixture SDK cannot prove provider receipt. To stop a live rollout, turn `META_TRACKING_ENABLED` off, release that configuration, and confirm fresh documents send no Meta requests. Ask testers to reload any already-open documents.

### Meta Pixel SDK on the Contact form

Leave `META_CONTACT_SDK_ENABLED` unset or `false` in production. All four Contact choices follow the same rule in both languages: a new acknowledged CRM submission can issue a short-lived receipt; one atomic claim lets the ready Contact SDK send a manual browser `Lead`. The existing script-free PageView is independent. The image-Lead and server-side Lead pilots are superseded.

- The SDK requires a fresh opt-in covering the script on the Contact page. A default PageView, earlier consent, and the form agreement do not qualify. Canonical document entry clears the query and incoming referrer before the form is shown. A document with an unapproved address or referrer cannot start this SDK. Withdrawal and navigation cancel pending work and revoke the SDK; keep the current draft on withdrawal and discard the old document when navigating out. A request already sent cannot be recalled.
- Run `node scripts/test-shop-privacy.mjs --meta-pixel=lead` and the Contact recovery integration tests. They exercise the manual Pixel commands with fictional data and a stub SDK. Before live testing, verify `autoConfig` is off in the bootstrap, Automatic Advanced Matching and automatic events are off in the dataset, and no Event Setup Tool, tag manager, or CRM integration fires another Lead. Inspect real SDK traffic before and during form entry and after submission; the app only sends the dataset, event name and opaque event ID, and SDK-owned traffic still needs review.
- Configure the exact origin, both localized Contact paths, shared Upstash Redis, and a 32-byte hex `META_CONTACT_SDK_SIGNING_KEY` only for an approved pilot. Require UNT privacy approval of all four choices in both languages and both published notices. Confirm CRM routing and the dataset with Blake; verify one fictional CRM record and one **Browser `Lead`** in Events Manager, including checks in mobile browsers used by the campaign. Keep `META_CONTACT_SDK_RELEASE_APPROVED` unset unless those release checks pass for both forms.
- Roll back with `META_CONTACT_SDK_ENABLED=false`. The server blocks new and outstanding receipts. Verify form delivery, scheduling, and the existing script-free PageView. If any inquiry context or SDK request fails privacy review, the rollout stays off on both routes.

### Public pages, bookstore, and office-link expansion

The expansion starts off. Set `META_EXPANSION_APPROVED_PAGE_KEYS` to the exact reviewed localized public paths and `META_EXPANSION_APPROVED_CONTENT_DIGESTS` to a JSON object with one matching digest per path. To collect candidate digests without sending events, set `META_PRINT_REVIEW_DIGESTS=true` in a local development run, leave Meta tracking disabled, and visit the published versions of the candidate pages. Next prints only the canonical path and its digest, never draft or excluded content. An invalid expansion manifest does not disable the existing Home, Contact, or Book PageViews or Contact Leads.

- `META_PUBLIC_PAGE_VIEWS_ENABLED`: send script-free, canonical PageViews. The Blog index never loads the SDK or sends search terms. Spanish E-commerce and Real Estate detail pages remain out because their main copy still contains English content.
- `META_BOOK_VIEWS_ENABLED` and `META_BOOK_CART_ENABLED`: enable book detail views and actual cart additions separately. The AddToCart event uses the manual SDK only on approved, checkout-ready storefront documents with a canonical URL and no referrer. `/books/` aliases, the cart route, checkout, and the receipt do not load the SDK for these events.
- `META_BOOK_PURCHASE_ENABLED`: issue a browser-bound measurement claim only for an opted-in bookstore checkout. The signed Stripe webhook records the verified paid amount and currency; the guest receipt and same consent grant unlock one Redis claim. The receipt uses a clean, isolated document for the pixel and sends no order identifier. Only a returning buyer with valid consent can count; closing the page or settling after the short browser retry window can leave an order unmeasured. Keep this feature off until checkout and delivery are verified.
- `META_CONTACT_CLICKS_ENABLED`: use the approved Contact SDK to count public office phone and email link clicks without sending the number or email address. Requires the Contact SDK and the broader opt-in. A footer link that navigates to Contact is not a phone or email click.
- `Schedule` is on hold: the embedded calendar reports iframe readiness, not a trusted confirmation tied to the same browser’s consent. Do not substitute a click, redirect, or uncorrelated CRM event. Keep appointment measurement out of the notice until this is supported.

Publish and verify both updated notices before enabling expansion events. Use `node scripts/test-shop-privacy.mjs --meta-pixel=expansion` for the isolated browser checks. Confirm the exact dataset and review real requests and Test Events before each live release. To roll back, disable only the affected expansion switch; keep the existing Meta flags, approvals, GoHighLevel, and payments settings intact.

## Rollback

Leave live flags off. Remove only the added analytics modules/routes/components and explicit integration imports/calls, using the baseline copies. Do not reset the dirty checkout. Remove only generated analytics TypeScript include paths if Next adds them again; stop only analytics child processes. No provider/credential/deployment rollback is needed.
