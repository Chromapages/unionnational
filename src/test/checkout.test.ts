import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { parseCheckoutItemsMetadata } from "@/lib/shop/order-metadata";
import { validOrderMetadataSignature } from "@/lib/shop/fulfillment";
import { randomUUID } from "node:crypto";

const mockEnv = vi.hoisted(() => ({
    values: {
        STRIPE_SECRET_KEY: "sk_test_checkout",
        STRIPE_WEBHOOK_SECRET: "whsec_test_secret",
        GHL_SHOP_PURCHASE_WEBHOOK_URL: "https://ghl.example.com/webhook",
    } as Record<string, string | undefined>,
}));

// Minimal mock for the Sanity client
const mockSanityFetch = vi.fn();
vi.mock("@/sanity/lib/client", () => ({
    client: { withConfig: () => ({ fetch: mockSanityFetch }) },
}));

// Mock stripe
const mockStripeCheckoutSessionsCreate = vi.fn();
const mockStripePriceRetrieve = vi.fn();
const mockQuota = vi.fn();
vi.mock("@/lib/shop/payment-storage", () => ({ getPaymentStorage: () => ({}) }));
vi.mock("@/lib/security/lead-ingress", () => ({ leadRequesterKey: () => "fixture-requester" }));
vi.mock("@/lib/security/rate-limiter", () => ({ checkRateLimit: mockQuota }));
vi.mock("@/lib/stripe", () => ({
    getStripe: () => ({
        checkout: {
            sessions: { create: async (options: unknown) => ({ id: "cs_test_regressionFixture", ...await mockStripeCheckoutSessionsCreate(options) }) },
        },
        prices: { retrieve: mockStripePriceRetrieve },
    }),
}));

// Mock env
vi.mock("@/lib/config/env", () => ({
    publicEnv: { baseUrl: "https://example.com" },
    getEnv: (key: string) => {
        return mockEnv.values[key];
    },
}));

// Mock observability
vi.mock("@/lib/observability/api-handler", () => ({
    createApiHandler: () => ({
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
        error: vi.fn(),
        json: (body: unknown, opts?: { status?: number; headers?: Record<string, string> }) => {
            return new Response(JSON.stringify(body), {
                status: opts?.status ?? 200,
                headers: { "Content-Type": "application/json" },
            });
        },
        jsonError: (message: string, status: number) =>
            new Response(JSON.stringify({ error: message }), { status }),
        rateLimitHeaders: () => ({}),
        traceId: "test-trace-id",
    }),
    getClientIp: () => "127.0.0.1",
    checkRateLimit: () => ({ limited: false, remaining: 30, resetAt: Date.now() + 60000 }),
    parseJsonBody: async () => ({ data: {}, error: null }),
    logRedacted: vi.fn(),
}));

vi.mock("@/lib/observability/request-metrics", () => ({
    incrementCounter: vi.fn(),
    withLatencyAsync: async (label: string, fn: () => unknown) => fn(),
}));

vi.mock("@/lib/observability/logger", () => ({
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    getTraceId: () => "test-trace-id",
}));

// ─── Helpers ────────────────────────────────────────────────────────────────

function buildCheckoutRequest(body: Record<string, unknown>): Request {
    return new Request("https://example.com/api/shop/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: randomUUID(), ...body }),
    });
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe("POST /api/shop/checkout", () => {
    beforeEach(() => {
        vi.stubEnv("SHOP_PAYMENTS_ENABLED", "true");
        vi.stubEnv("SANITY_PAYMENT_PROJECT_ID", "private-fixture");
        vi.clearAllMocks();
        mockSanityFetch.mockReset();
        mockStripeCheckoutSessionsCreate.mockReset();
        mockQuota.mockReset().mockResolvedValue({ success: true, remaining: 29, resetTime: Date.now() + 60000 });
        mockStripePriceRetrieve.mockReset().mockImplementation(async (id: string) => ({
            id, active: true, type: "one_time", currency: "usd", product: "prod_fixture",
            unit_amount: id === "price_fixtureAudio" ? 2700 : id === "price_1TOlaABBqB7ETKuVEsvwS7ce" || id === "price_fixturePdf" ? 2900 : id === "price_shipping123" ? 5900 : 4900,
        }));
        vi.stubEnv("GHL_SHOP_FULFILLMENT_ALLOWED_HOSTS", "ghl.example.com");
        vi.stubEnv("GHL_SHOP_FULFILLMENT_SECRET", "fixture-only-32-character-minimum-secret");
        vi.stubEnv("GHL_SHOP_FULFILLMENT_CONTRACT_CONFIRMED", "true");
        vi.stubEnv("SHOP_RECEIPT_SIGNING_SECRET", "fixture-only-distinct-receipt-signing-secret");
        vi.stubEnv("SANITY_PAYMENT_DATASET", "fixture-payments");
        vi.stubEnv("SANITY_PAYMENT_AUTH_TOKEN", "fixture-token");
        vi.stubEnv("SANITY_PAYMENT_PRIVATE_CONFIRMED", "true");
        vi.stubEnv("SANITY_PAYMENT_MIGRATION_CONFIRMED", "true");
        vi.stubEnv("SHOP_VERIFIED_OFFERS", JSON.stringify([
            { slug: "the-s-corp-playbook", editionId: "digital-key", unitAmount: 2900, format: "digital", language: null, stripePriceId: "price_fixturePdf", stripeProductId: "prod_fixture" },
            { slug: "the-s-corp-playbook", editionId: "current-digital-key", unitAmount: 2900, format: "digital", language: null, stripePriceId: "price_fixturePdf", stripeProductId: "prod_fixture" },
            { slug: "the-s-corp-playbook", editionId: "audio-key", unitAmount: 2700, format: "audio", language: null, stripePriceId: "price_fixtureAudio", stripeProductId: "prod_fixture" },
            { slug: "the-s-corp-playbook", editionId: "print-key", unitAmount: 5900, format: "physical", language: null, stripePriceId: "price_shipping123", stripeProductId: "prod_fixture", shipping: "included-us-ca" },
        ]));
        mockEnv.values.STRIPE_SECRET_KEY = "sk_test_checkout";
        mockEnv.values.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";
        mockEnv.values.GHL_SHOP_PURCHASE_WEBHOOK_URL = "https://ghl.example.com/webhook";
    });
    afterEach(() => vi.unstubAllEnvs());


    it("returns 400 EMPTY_CART when items array is empty", async () => {
        const req = buildCheckoutRequest({ items: [] });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.code).toBe("EMPTY_CART");
    });

    it("returns 400 INVALID_CART_ITEM when productId is missing", async () => {
        const req = buildCheckoutRequest({
            items: [{ slug: "test-product", quantity: 1 }],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.code).toBe("INVALID_CART_ITEM");
    });

    it("returns 400 INVALID_CART_ITEM when quantity is missing or invalid", async () => {
        const req = buildCheckoutRequest({
            items: [{ productId: "prod-1", slug: "test-product", quantity: 0 }],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.code).toBe("INVALID_CART_ITEM");
    });

    it("identifies the stale cart line when the published product was removed", async () => {
        mockSanityFetch.mockResolvedValueOnce([]);

        const req = buildCheckoutRequest({
            items: [{ productId: "prod-nonexistent", slug: "nonexistent", quantity: 1 }],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(409);
        expect(await res.json()).toMatchObject({ code: "OFFER_UNAVAILABLE", item: { productId: "prod-nonexistent", slug: "nonexistent" } });
    });


    it("uses a server-approved edition mapping while ignoring client offer hints", async () => {
        const productId = "038a9b49-ee53-4e6a-9897-e9fe51693396";
        const slug = "the-s-corp-playbook";
        mockSanityFetch.mockResolvedValueOnce([{ _id: productId, title: "The S-Corp Playbook", slug, editions: [{ _key: "current-digital-key", name: "Digital PDF", price: 29, format: "digital", stripePriceId: "price_fixturePdf", stripeProductId: "prod_fixture" }] }]);
        mockStripeCheckoutSessionsCreate.mockResolvedValueOnce({ url: "https://checkout.stripe.com/test-session" });
        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(buildCheckoutRequest({ items: [{ productId, slug, editionId: "current-digital-key", expectedUnitAmount: 2900, editionName: "Audiobook", format: "physical", stripePriceId: "price_forged", requiresShipping: true, quantity: 1 }] }) as NextRequest);
        expect(res.status).toBe(200);
        const createCall = mockStripeCheckoutSessionsCreate.mock.calls[0][0];
        expect(createCall.line_items).toEqual([{ price: "price_fixturePdf", quantity: 1 }]);
        expect(createCall.metadata).toMatchObject({ has_digital: "true", has_physical: "false", items_version: "1" });
        expect(createCall.shipping_address_collection).toBeUndefined();
    });

    it.each(["digital", "hardcover", "audio", "digital-print-bundle"])("blocks Blueprint checkout for %s before CMS or Stripe", async (editionId) => {
        const { POST } = await import("@/app/api/shop/checkout/route");
        const request = buildCheckoutRequest({ items: [
            { productId: "p-1", slug: "another-book", quantity: 1 },
            { productId: "p-2", slug: "the-money-making-blueprint-for-construction-companies", editionId, quantity: 1 },
        ] });
        const response = await POST(request as NextRequest);
        expect(response.status).toBe(409);
        expect(await response.json()).toMatchObject({ ok: false, code: "OFFER_UNAVAILABLE" });
        expect(mockSanityFetch).not.toHaveBeenCalled();
        expect(mockStripePriceRetrieve).not.toHaveBeenCalled();
        expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    describe("approved Blueprint bundle", () => {
        const slug = "the-money-making-blueprint-for-construction-companies";
        const edition = { _key: "full-bundle", name: "Paquete: PDF y audio", price: 29, format: "bundle", stripePriceId: "price_BlueprintFixture", stripeProductId: "prod_BlueprintFixture" };
        const product = { _id: "fixture-blueprint", title: "Blueprint", slug, editions: [edition] };
        const line = { productId: product._id, slug, editionId: edition._key, quantity: 1, expectedUnitAmount: 2900 };
        const stripePrice = { id: edition.stripePriceId, active: true, type: "one_time", currency: "usd", product: edition.stripeProductId, unit_amount: 2900 };

        beforeEach(() => {
            vi.stubEnv("BLUEPRINT_CHECKOUT_SHIPPING", "included-us-ca");
            vi.stubEnv("BLUEPRINT_CHECKOUT_PRICE_ID", edition.stripePriceId);
            vi.stubEnv("BLUEPRINT_CHECKOUT_PRODUCT_ID", edition.stripeProductId);
            vi.stubEnv("SANITY_PAYMENT_DATASET", "fixture-payments");
            vi.stubEnv("SANITY_PAYMENT_AUTH_TOKEN", "fixture-token");
            vi.stubEnv("SANITY_PAYMENT_PRIVATE_CONFIRMED", "true");
            vi.stubEnv("SANITY_PAYMENT_MIGRATION_CONFIRMED", "true");
            mockSanityFetch.mockResolvedValue([product]);
            mockStripePriceRetrieve.mockResolvedValue(stripePrice);
            mockStripeCheckoutSessionsCreate.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_test_fixture" });
        });

        it.each(["en", "es"])("opens one $29 USD bundle with included shipping and mailing address in %s", async (locale) => {
            const { POST } = await import("@/app/api/shop/checkout/route");
            const response = await POST(buildCheckoutRequest({ locale, items: [line] }) as NextRequest);
            expect(response.status).toBe(200);
            expect(await response.json()).toMatchObject({ ok: true, code: "STRIPE_CHECKOUT_SESSION_CREATED" });
            expect(mockStripePriceRetrieve).toHaveBeenCalledExactlyOnceWith(edition.stripePriceId);
            const [session] = mockStripeCheckoutSessionsCreate.mock.calls[0];
            expect(session).toMatchObject({
                mode: "payment", locale, adaptive_pricing: { enabled: false },
                line_items: [{ price: edition.stripePriceId, quantity: 1 }],
                shipping_address_collection: { allowed_countries: ["US", "CA"] },
                shipping_options: [{ shipping_rate_data: { type: "fixed_amount", fixed_amount: { amount: 0, currency: "usd" } } }],
                cancel_url: `https://example.com/${locale}/construction/profit-blueprint#book-sales`,
                metadata: { order_source: "unt_bookstore", fulfillment_status: "pending", has_physical: "true", has_digital: "true" },
            });
            expect(parseCheckoutItemsMetadata(session.metadata)).toMatchObject([{ s: slug, e: edition._key, t: "bundle", sh: true, pr: edition.stripePriceId, q: 1 }]);
            expect(validOrderMetadataSignature(session.metadata, "whsec_test_secret")).toBe(true);
        });

        it.each(["shipping approval", "private storage", "fulfillment contract"] as const)("keeps checkout off without %s", async (missing) => {
            vi.stubEnv({ "shipping approval": "BLUEPRINT_CHECKOUT_SHIPPING", "private storage": "SANITY_PAYMENT_PRIVATE_CONFIRMED", "fulfillment contract": "GHL_SHOP_FULFILLMENT_CONTRACT_CONFIRMED" }[missing], "");
            const { POST } = await import("@/app/api/shop/checkout/route");
            expect((await POST(buildCheckoutRequest({ items: [line] }) as NextRequest)).status).toBe(409);
            expect(mockSanityFetch).not.toHaveBeenCalled();
            expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
        });

        it.each([5900, 5995])("does not open Stripe checkout when the provider amount is %i cents", async (unit_amount) => {
            mockStripePriceRetrieve.mockResolvedValue({ ...stripePrice, unit_amount });
            const { POST } = await import("@/app/api/shop/checkout/route");
            const response = await POST(buildCheckoutRequest({ items: [line] }) as NextRequest);
            expect(response.status).toBe(409);
            expect(await response.json()).toMatchObject({ code: "OFFER_UNAVAILABLE" });
            expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
        });

        it("rejects old edition IDs even if a $29 bundle exists", async () => {
            const { POST } = await import("@/app/api/shop/checkout/route");
            expect((await POST(buildCheckoutRequest({ items: [{ ...line, editionId: "hardcover" }] }) as NextRequest)).status).toBe(409);
            expect(mockStripePriceRetrieve).not.toHaveBeenCalled();
        });
    });

    it("rejects stale edition IDs instead of trusting display-format hints", async () => {
        const mockProduct = {
            _id: "038a9b49-ee53-4e6a-9897-e9fe51693396",
            title: "The S-Corp Playbook",
            slug: "the-s-corp-playbook",
            buyLink: null,
            price: 2900,
            stripePriceId: undefined,
            editions: [
                {
                    _key: "current-digital-key",
                    name: "Digital PDF",
                    price: 29,
                    format: "digital",
                    stripePriceId: undefined,
                },
            ],
        };

        mockSanityFetch.mockResolvedValueOnce([mockProduct]);
        mockStripeCheckoutSessionsCreate.mockResolvedValueOnce({
            url: "https://checkout.stripe.com/test-session",
        });

        const req = buildCheckoutRequest({
            items: [
                {
                    productId: "038a9b49-ee53-4e6a-9897-e9fe51693396",
                    slug: "the-s-corp-playbook",
                    editionId: "old-digital-key",
                    editionName: "Digital PDF",
                    format: "digital",
                    quantity: 1,
                },
            ],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(409);
        expect((await res.json()).code).toBe("OFFER_UNAVAILABLE");
        expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    it("rejects a swapped catalog Stripe price instead of overriding it from client format", async () => {
        const mockProduct = {
            _id: "038a9b49-ee53-4e6a-9897-e9fe51693396",
            title: "The S-Corp Playbook",
            slug: "the-s-corp-playbook",
            buyLink: null,
            price: 2900,
            stripePriceId: undefined,
            editions: [
                {
                    _key: "digital-key",
                    name: "Digital PDF",
                    price: 29,
                    format: "digital",
                    stripePriceId: "price_fixtureAudio",
                },
            ],
        };

        mockSanityFetch.mockResolvedValueOnce([mockProduct]);
        mockStripeCheckoutSessionsCreate.mockResolvedValueOnce({
            url: "https://checkout.stripe.com/test-session",
        });

        const req = buildCheckoutRequest({
            items: [
                {
                    productId: "038a9b49-ee53-4e6a-9897-e9fe51693396",
                    slug: "the-s-corp-playbook",
                    editionId: "digital-key",
                    editionName: "Digital PDF",
                    format: "digital",
                    quantity: 1,
                },
            ],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(409);
        expect((await res.json()).code).toBe("OFFER_UNAVAILABLE");
        expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    it("rejects stale digital catalog price/format despite client digital hints", async () => {
        const mockProduct = {
            _id: "038a9b49-ee53-4e6a-9897-e9fe51693396",
            title: "The S-Corp Playbook",
            slug: "the-s-corp-playbook",
            buyLink: null,
            price: 2900,
            stripePriceId: undefined,
            editions: [
                {
                    _key: "digital-key",
                    name: "Digital PDF",
                    price: 29,
                    format: "physical",
                    stripePriceId: "price_fixtureAudio",
                },
            ],
        };

        mockSanityFetch.mockResolvedValueOnce([mockProduct]);
        mockStripeCheckoutSessionsCreate.mockResolvedValueOnce({
            url: "https://checkout.stripe.com/test-session",
        });

        const req = buildCheckoutRequest({
            items: [
                {
                    productId: "038a9b49-ee53-4e6a-9897-e9fe51693396",
                    slug: "the-s-corp-playbook",
                    editionId: "digital-key",
                    editionName: "Digital PDF",
                    format: "digital",
                    quantity: 1,
                },
            ],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(409);
        expect((await res.json()).code).toBe("OFFER_UNAVAILABLE");
        expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    it("rejects stale audio catalog price/format despite client audio hints", async () => {
        const mockProduct = {
            _id: "038a9b49-ee53-4e6a-9897-e9fe51693396",
            title: "The S-Corp Playbook",
            slug: "the-s-corp-playbook",
            buyLink: null,
            price: 2700,
            stripePriceId: undefined,
            editions: [
                {
                    _key: "audio-key",
                    name: "Audiobook",
                    price: 27,
                    format: "digital",
                    stripePriceId: "price_fixturePdf",
                },
            ],
        };

        mockSanityFetch.mockResolvedValueOnce([mockProduct]);
        mockStripeCheckoutSessionsCreate.mockResolvedValueOnce({
            url: "https://checkout.stripe.com/test-session",
        });

        const req = buildCheckoutRequest({
            items: [
                {
                    productId: "038a9b49-ee53-4e6a-9897-e9fe51693396",
                    slug: "the-s-corp-playbook",
                    editionId: "audio-key",
                    editionName: "Audiobook",
                    format: "audio",
                    quantity: 1,
                },
            ],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(409);
        expect((await res.json()).code).toBe("OFFER_UNAVAILABLE");
        expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    it("rejects a client-created audio offer absent from the server catalog", async () => {
        const mockProduct = {
            _id: "038a9b49-ee53-4e6a-9897-e9fe51693396",
            title: "The S-Corp Playbook",
            slug: "the-s-corp-playbook",
            buyLink: null,
            price: 2700,
            stripePriceId: undefined,
            editions: [
                {
                    _key: "digital-key",
                    name: "Digital PDF",
                    price: 27,
                    format: "digital",
                    stripePriceId: "price_fixturePdf",
                },
            ],
        };

        mockSanityFetch.mockResolvedValueOnce([mockProduct]);
        mockStripeCheckoutSessionsCreate.mockResolvedValueOnce({
            url: "https://checkout.stripe.com/test-session",
        });

        const req = buildCheckoutRequest({
            items: [
                {
                    productId: "038a9b49-ee53-4e6a-9897-e9fe51693396",
                    slug: "the-s-corp-playbook",
                    editionId: "audio",
                    editionName: "Audiobook",
                    format: "audio",
                    fulfillmentType: "audio",
                    requiresShipping: false,
                    quantity: 1,
                },
            ],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(409);
        expect((await res.json()).code).toBe("OFFER_UNAVAILABLE");
        expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    it("returns a clean price-missing response for the unconfigured strategy-call order bump", async () => {
        const mockProduct = {
            _id: "038a9b49-ee53-4e6a-9897-e9fe51693396",
            title: "The S-Corp Playbook",
            slug: "the-s-corp-playbook",
            buyLink: null,
            price: 2700,
            stripePriceId: undefined,
            editions: [],
            orderBump: {
                _key: "strategy-call",
                name: "30-Min Tax Strategy Call with Jason",
                price: 97,
                format: "service",
                stripePriceId: "price_1STRATEGY_STRATEGY_STRATEGY",
            },
        };

        mockSanityFetch.mockResolvedValueOnce([mockProduct]);

        const req = buildCheckoutRequest({
            items: [
                {
                    productId: "038a9b49-ee53-4e6a-9897-e9fe51693396",
                    slug: "the-s-corp-playbook",
                    editionId: "strategy-call",
                    editionName: "30-Min Tax Strategy Call with Jason",
                    format: "service",
                    fulfillmentType: "service",
                    requiresShipping: false,
                    quantity: 1,
                },
            ],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(409);
        const body = await res.json();
        expect(body.code).toBe("OFFER_UNAVAILABLE");
        expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    it("returns OFFER_UNAVAILABLE when no exact verified edition is configured", async () => {
        const mockProductNoPrice = {
            _id: "prod-noprice",
            title: "No Price Product",
            slug: "no-price-product",
            buyLink: null,
            price: 0,
            stripePriceId: undefined,
            editions: [],
        };

        mockSanityFetch.mockResolvedValueOnce([mockProductNoPrice]);

        const req = buildCheckoutRequest({
            items: [{ productId: "prod-noprice", slug: "no-price-product", quantity: 1 }],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(409);
        const body = await res.json();
        expect(body.code).toBe("OFFER_UNAVAILABLE");
    });

    it("does not read Sanity or Stripe if payments are not configured", async () => {
        mockEnv.values.STRIPE_SECRET_KEY = undefined;
        const { POST } = await import("@/app/api/shop/checkout/route");
        const response = await POST(buildCheckoutRequest({ items: [{ productId: "prod-config", slug: "the-s-corp-playbook", editionId: "digital-key", quantity: 1, expectedUnitAmount: 2900 }] }) as NextRequest);
        expect(response.status).toBe(409);
        expect(await response.json()).toMatchObject({ code: "OFFER_UNAVAILABLE" });
        expect(mockSanityFetch).not.toHaveBeenCalled();
        expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
    });

    it("passes shipping metadata when item requires shipping", async () => {
        const mockProduct = {
            _id: "prod-shipping",
            title: "Physical Book",
            slug: "the-s-corp-playbook",
            editions: [{ _key: "print-key", name: "Print", price: 59, format: "physical", stripePriceId: "price_shipping123", stripeProductId: "prod_fixture" }],
        };

        mockSanityFetch.mockResolvedValueOnce([mockProduct]);
        mockStripeCheckoutSessionsCreate.mockResolvedValueOnce({
            url: "https://checkout.stripe.com/session-shipping",
        });

        const req = buildCheckoutRequest({
            items: [
                {
                    productId: "prod-shipping",
                    slug: "the-s-corp-playbook", editionId: "print-key", expectedUnitAmount: 5900,
                    quantity: 1,
                    fulfillmentType: "physical",
                    requiresShipping: true,
                },
            ],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(200);
        expect(mockStripeCheckoutSessionsCreate).toHaveBeenCalled();

        const createCall = mockStripeCheckoutSessionsCreate.mock.calls[0][0];
        expect(createCall.shipping_address_collection).toBeDefined();
        expect(createCall.metadata.has_physical).toBe("true");
    });

    it("returns CART_TOO_LARGE when approved lines exceed the complete metadata budget", async () => {
        const slug = "the-s-corp-playbook";
        const productId = "p".repeat(181);
        const editions = Array.from({ length: 45 }, (_, index) => ({
            _key: `${"e".repeat(180)}${index}`, name: "n".repeat(200), price: 29,
            format: "digital", stripePriceId: "price_fixturePdf", stripeProductId: "prod_fixture",
        }));
        vi.stubEnv("SHOP_VERIFIED_OFFERS", JSON.stringify(editions.map(({ _key, format, stripePriceId, stripeProductId }) =>
            ({ slug, editionId: _key, unitAmount: 2900, format, language: null, stripePriceId, stripeProductId }))));
        const manyItems = editions.map(({ _key }) => ({ productId, slug, editionId: _key, quantity: 1, expectedUnitAmount: 2900 }));
        mockSanityFetch.mockResolvedValueOnce([{ _id: productId, slug, editions }]);

        const req = buildCheckoutRequest({ items: manyItems });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.code).toBe("CART_TOO_LARGE");
    });

    it("returns 429 when rate limit is exceeded", async () => {
        mockQuota.mockResolvedValueOnce({ success: false, remaining: 0, resetTime: Date.now() + 60000 });
        const req = buildCheckoutRequest({
            items: [{ productId: "prod-rl", slug: "rate-limited", quantity: 1 }],
        });

        const { POST } = await import("@/app/api/shop/checkout/route");
        const res = await POST(req as unknown as NextRequest);

        expect(res.status).toBe(429);
        expect((await res.json()).code).toBe("RATE_LIMITED");
        expect(mockSanityFetch).not.toHaveBeenCalled();
        expect(mockStripeCheckoutSessionsCreate).not.toHaveBeenCalled();
    });
});
