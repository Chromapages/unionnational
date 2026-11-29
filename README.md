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
npm run dev          # Start Webpack development server on port 3000 (.next)
npm run dev:3001     # Start a separate Webpack preview on port 3001 (.next-3001)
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

On `/en/services` and `/es/services`, the chooser gives tax planning, bookkeeping catch-up, and IRS notices one localized next step each. Open the related-services comparison for the original tax and bookkeeping recommendations and pricing. The Business Decisions and Business Operations tabs remain available.

## Quality Gates

Run these source checks before merging or deploying:

```bash
npm exec tsc -- --noEmit  # TypeScript type check
npm run lint              # ESLint
npm run test:coverage     # Unit tests with coverage
npm run build             # Production build
npm audit --audit-level=high  # Security audit
```

`npm run shop:readiness` validates local configuration and the price map without contacting providers. Missing or invalid private payment storage, migration, or authenticated receiver configuration is a failure, not a warning. Routine CI runs this check with synthetic fixtures and `SHOP_READINESS_STATIC=1`, without payment credentials. A passing build, local preview, or configuration check does not verify live lead, email, or payment delivery.

Public `/readyz` returns only `configuration_ready` (200) or `not_ready` (503), with `Cache-Control: no-store`. It checks configuration, not live provider health. Run the local readiness CLI for detailed payment configuration names; use the operational runbooks for authorized provider verification.

The construction Blueprint is inquiry-only by default. Only after UNT confirms the live offer, set the server-only `BLUEPRINT_CHECKOUT_PRICE_ID` and `BLUEPRINT_CHECKOUT_PRODUCT_ID` to the verified Stripe IDs, and `BLUEPRINT_CHECKOUT_SHIPPING=included-us-ca` if standard U.S./Canada shipping is included at $0. The published bundle edition must match those IDs, have format `bundle`, and cost $29 USD. Existing Stripe, receipt, private storage, shared quota and authenticated fulfillment requirements still apply. Confirm print inventory and shipping coverage, edition language, and paid digital and audio delivery before enabling.

The rest of the bookstore is browse-only until the server's `SHOP_VERIFIED_OFFERS` JSON array contains an owner-verified edition. Each row specifies `slug`, exact Sanity `editionId` (`_key`), `stripePriceId`, `stripeProductId`, USD `unitAmount` in integer cents, `format` (`digital`, `audio`, `physical`, or `bundle`), and content `language` (`en`, `es`, or `null`). Physical and bundle rows also require `shipping: "included-us-ca"` after owner confirmation. Published Sanity fields must match; checkout independently verifies the Stripe Price before creating a session. A listing, an old price-map entry, or a CMS `buyLink` cannot authorize a sale. Confirm tax treatment, delivery, and returns with UNT before configuring an edition.

## Environment Variables

Set the variables for the external integrations you use. A read-only local preview can start with the public CMS defaults in `src/lib/config/env.ts`; lead and payment flows require their own configuration.

The homepage uses local EN/ES messages for hero copy and Sanity for media, trust logos, and site settings. It does not require Contentful credentials.

### GoHighLevel (GHL)

| Variable | Description |
|---|---|
| `GHL_WEBHOOK_URL` | General server-side lead receiver URL |
| `GHL_SCORP_ESTIMATOR_WEBHOOK_URL` | S-Corp estimator webhook URL |
| `GHL_SURVEY_WEBHOOK_URL` | Survey webhook URL |
| `HEALTH_SURVEY_FINGERPRINT_MIGRATION_CONFIRMED` | Exact `true` only after approved legacy survey reservation evidence/mapping; otherwise production general-assessment delivery and readiness fail closed |
| `GHL_TAX_ANALYSIS_WEBHOOK_URL` | Tax analysis webhook URL |
| `GHL_APPLICATION_WEBHOOK_URL` | Application webhook URL |
| `GHL_RESTAURANT_APPLICATION_WEBHOOK_URL` | Restaurant application webhook URL |
| `GHL_CONSTRUCTION_CHECKLIST_WEBHOOK_URL` | Construction checklist webhook URL |
| `GHL_CONSTRUCTION_ASSESSMENT_WEBHOOK_URL` | Construction assessment webhook URL |
| `GHL_BLUEPRINT_MORE_INFO_WEBHOOK_URL` | Blueprint information-request webhook URL |

Purchase delivery additionally requires an approved HTTPS receiver, exact hostname allowlist, HMAC secret, and owner-confirmed durable acknowledgement/idempotency contract. Follow [Shop fulfillment recovery](docs/shop-fulfillment-recovery.md) for the exact configuration and verification gates. Do not enable a confirmation flag merely because a local test passes.

Before releasing the versioned health assessment, follow [Health survey fingerprint migration](docs/operations/health-survey-fingerprint-migration.md). The new confirmation gate prevents old accepted/uncertain reservations from being bypassed during the fingerprint transition. No production migration or configuration is inferred from a passing build.

### Stripe

| Variable | Description |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |

### Sanity

| Variable | Description |
|---|---|
| `SANITY_AUTH_TOKEN` | Scoped server/admin Sanity API token; never a `NEXT_PUBLIC_` value |
| `SANITY_REVALIDATE_SECRET` | Secret for on-demand revalidation |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | Sanity project ID (public) |
| `NEXT_PUBLIC_SANITY_DATASET` | Sanity dataset name (public) |
| `NEXT_PUBLIC_SANITY_API_VERSION` | Sanity API version (public) |

Payment state uses a separate private `SANITY_PAYMENT_DATASET` and `SANITY_PAYMENT_AUTH_TOKEN`. Verify anonymous denial, least-privilege grants, and legacy recovery migration before setting the private/migration confirmation flags. Public Content Lake assets do not become private through a website gate. The [payment runbook](docs/shop-fulfillment-recovery.md) records the required evidence.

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

Embedded Studio (`/hq`) checks version metadata at `https://sanity-cdn.com/v1/modules/`. Only the Studio's `connect-src` policy allows that path; the public site's policy is unchanged.

Studio hides Structured Data Type and Keywords for individual service pages (`servicePage`) only. The services directory (`servicesPage`) and other document types that use the shared SEO object still show both inputs. Existing values and frontend rendering are unchanged.

Individual service pages use shared pricing offers and keep the legacy fit checklist as a fallback when grouped criteria are absent. The optional standalone overview video accepts a direct HTTPS MP4 or WebM from `content.apisystem.tech` or `cdn.sanity.io`; unsupported URLs omit the entire section. When providing an English WebVTT caption track, host both files with CORS enabled.

### Bilingual blog

`/en/blog` and `/es/blog` read the published Sanity inventory and search the localized article titles and excerpts. Blog authoring and rendering are text-only, including the blog's SEO fields. Author references and non-image metadata remain available; the site does not synthesize bylines, dates or reading times. Shared team photos, playbook covers, site SEO imagery and stored assets are unchanged.

### GHL Integration

CRM contracts are in `src/lib/ghl/`; durable duplicate-safe delivery is in `src/lib/leads/`. Uncertain delivery stays reserved until an authorized operator reconciles receiver evidence.

### Stripe

Stripe logic is in `src/lib/stripe.ts` and `src/lib/shop/`. Webhook idempotency uses revision-guarded `stripeWebhookIdempotency` documents in the separate private operational dataset. Failed or uncertain fulfillment remains recoverable without charging again.

### Observability

`src/lib/observability/` emits bounded redacted structured logs and request metrics to the host log sink. No OpenTelemetry collector is installed. Configure retention, alerts, and recovery ownership on the actual host using the [operations runbook](docs/operations/repository-release-security.md).

## Contact inquiry behavior

The Contact form has two required steps: choose a goal, then provide contact details and consent. **Change** returns to the goal without clearing details already entered. The form does not store an unsent draft. Reloading, leaving, or using browser history may clear it.

Changing languages with an unsent draft opens a warning. Keep editing leaves the draft intact; confirming loads the localized Contact page without transferring the entries or immediately broadcasting the change to other tabs. Passive locale changes are ignored while Contact has a protected draft, an unresolved send, or an open dialog. A send in progress or with an unresolved outcome shows its current status instead of offering to clear the request.

Contact's office links and first-visit cookie choices are in the page flow; optional tracking is not required to use the form. Scheduling appears only after the inquiry is acknowledged and can be skipped.

The submission ID, retry payload, and delivery state stay in the form. An uncertain retry reuses the original ID and payload; an acknowledged inquiry stores only the existing session receipt marker for scheduling. The submission, provider, and calendar contracts are unchanged.
