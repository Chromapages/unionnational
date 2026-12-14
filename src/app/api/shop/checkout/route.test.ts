import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { CONSTRUCTION_BLUEPRINT_SLUG } from "@/lib/shop/commerce";
import { parseCheckoutItemsMetadata } from "@/lib/shop/order-metadata";
import { validOrderMetadataSignature } from "@/lib/shop/fulfillment";

const createSession = vi.fn();
const retrievePrice = vi.fn();
const budgets = vi.hoisted(() => ({ identity: "fixture", check: vi.fn() }));
const fixtures = vi.hoisted(() => ({ fetch: vi.fn(), assets: vi.fn() }));
vi.mock("@/lib/shop/bundle-assets", () => ({ bundleAssetsReady: fixtures.assets }));
vi.mock("@/lib/security/rate-limiter", () => ({ getClientIdentifier: () => "127.0.0.1", checkRateLimit: budgets.check }));
vi.mock("@/lib/security/lead-ingress", () => ({ leadRequesterKey: () => budgets.identity }));
vi.mock("@/lib/stripe", () => ({ getStripe: () => ({ prices: { retrieve: retrievePrice }, checkout: { sessions: { create: createSession } } }) }));
vi.mock("@/lib/shop/payment-storage", () => ({ getPaymentStorage: () => ({}) }));
vi.mock("@/lib/config/env", () => ({
    publicEnv: { baseUrl: "https://unt.example.test" },
    getEnv: (key: string) => key === "STRIPE_SECRET_KEY" ? "sk_test_only" : key === "STRIPE_WEBHOOK_SECRET" ? "fixture_secret" : key === "GHL_SHOP_PURCHASE_WEBHOOK_URL" ? "https://receiver.example.test/order" : undefined,
}));
vi.mock("@/sanity/lib/client", () => ({ client: { withConfig: () => ({ fetch: fixtures.fetch }) } }));
vi.mock("@/lib/observability/api-handler", () => ({
    createApiHandler: () => ({
        log: { warn: vi.fn(), error: vi.fn() }, error: vi.fn(),
        json: (body: unknown, options?: { status?: number; headers?: HeadersInit }) => new Response(JSON.stringify(body), { status: options?.status ?? 200, headers: options?.headers }),
        rateLimitHeaders: () => ({}), traceId: "trace-test",
    }),
    getClientIp: () => "127.0.0.1",
    checkRateLimit: () => ({ limited: false, remaining: 29, resetAt: Date.now() + 60000 }),
}));
vi.mock("@/lib/observability/request-metrics", () => ({
    incrementCounter: vi.fn(), withLatencyAsync: (_name: string, fn: () => Promise<unknown>) => fn(),
}));

const slug = "the-s-corp-playbook";
const edition = { _key: "bundle", language: "en", name: "Full Bundle", price: 29, format: "bundle", stripePriceId: "price_test", stripeProductId: "prod_fixture" };
const line = { productId: "product-1", slug, quantity: 1, editionId: "bundle", expectedUnitAmount: 2900 };

function request(locale?: unknown, returnUrl?: unknown, extra: Record<string, unknown> = {}) {
    return new Request("https://unt.example.test/api/shop/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            items: [line], requestId: randomUUID(),
            locale, returnUrl, ...extra,
        }),
    }) as NextRequest;
}

beforeEach(() => {
    vi.stubEnv("SHOP_PAYMENTS_ENABLED", "true");
    vi.stubEnv("SANITY_PAYMENT_PROJECT_ID", "private-fixture");
    budgets.identity = "fixture";
    budgets.check.mockReset().mockResolvedValue({ success: true, remaining: 29, resetTime: Date.now() + 60000 });
    createSession.mockReset().mockResolvedValue({ id: "cs_test_checkoutFixture", url: "https://checkout.stripe.test/session" });
    retrievePrice.mockReset().mockResolvedValue({ id: "price_test", product: { id: "prod_fixture", active: true }, tax_behavior: "exclusive", active: true, type: "one_time", currency: "usd", unit_amount: 2900 });
    vi.stubEnv("GHL_SHOP_FULFILLMENT_SECRET", "fixture-only-32-character-minimum-secret");
    vi.stubEnv("GHL_SHOP_FULFILLMENT_ALLOWED_HOSTS", "receiver.example.test");
    vi.stubEnv("GHL_SHOP_FULFILLMENT_CONTRACT_CONFIRMED", "true");
    vi.stubEnv("SHOP_RECEIPT_SIGNING_SECRET", "fixture-only-distinct-receipt-signing-secret");
    vi.stubEnv("SANITY_PAYMENT_DATASET", "fixture-private");
    vi.stubEnv("SANITY_PAYMENT_AUTH_TOKEN", "fixture-only");
    vi.stubEnv("SANITY_PAYMENT_PRIVATE_CONFIRMED", "true");
    vi.stubEnv("SANITY_PAYMENT_MIGRATION_CONFIRMED", "true");
    fixtures.assets.mockReset().mockResolvedValue(true);
    vi.stubEnv("SHOP_PRINT_OWNER", "fixture-operator");
    vi.stubEnv("SCORP_CHECKOUT_ENABLED", "true");
    vi.stubEnv("SCORP_CHECKOUT_SHIPPING", "flat-5-us-ca");
    vi.stubEnv("SCORP_CHECKOUT_PRICE_ID", edition.stripePriceId);
    vi.stubEnv("SCORP_CHECKOUT_PRODUCT_ID", edition.stripeProductId);
    vi.stubEnv("SHOP_VERIFIED_OFFERS", JSON.stringify([{ slug, format: "digital", language: null, editionId: "bundle", unitAmount: 2900, stripePriceId: "price_test", stripeProductId: "prod_fixture" }]));
    for (const key of ["BLUEPRINT_CHECKOUT_PRICE_ID", "BLUEPRINT_CHECKOUT_PRODUCT_ID", "BLUEPRINT_CHECKOUT_SHIPPING"]) vi.stubEnv(key, "");
    fixtures.fetch.mockReset().mockResolvedValue([{ _id: "product-1", slug, editions: [edition] }]);
});
afterEach(() => vi.unstubAllEnvs());

it("returns an uncached 503 before reading a request when payments are disabled", async () => {
    vi.stubEnv("SHOP_PAYMENTS_ENABLED", undefined);
    const access = vi.fn(() => { throw new Error("Disabled checkout touched the request"); });
    const { POST } = await import("./route");
    const response = await POST(new Proxy(request("en"), { get: access }));
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ ok: false, code: "CHECKOUT_DISABLED" });
    expect(access).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
    expect(retrievePrice).not.toHaveBeenCalled();
    expect(fixtures.fetch).not.toHaveBeenCalled();
    expect(budgets.check).not.toHaveBeenCalled();
});

it("does not collapse all unknown buyers into a shared thirty-request identity", async () => {
    budgets.identity = "anonymous";
    const { POST } = await import("./route");
    expect((await POST(request("en"))).status).toBe(200);
    expect(budgets.check).toHaveBeenCalledExactlyOnceWith("shop-checkout:global", 120, 60000);
});

it("rejects an exhausted verified buyer before spending global checkout capacity", async () => {
    budgets.check.mockResolvedValue({ success: false, remaining: 0, resetTime: Date.now() + 60000 });
    const { POST } = await import("./route");
    expect((await POST(request("en"))).status).toBe(429);
    expect(budgets.check).toHaveBeenCalledExactlyOnceWith("shop-checkout:fixture", 30, 60000);
    expect(createSession).not.toHaveBeenCalled();
});

it.each(["en", "es"])("returns %s checkout to the same locale", async (locale) => {
    const { POST } = await import("./route");
    expect((await POST(request(locale))).status).toBe(200);
    const options = createSession.mock.calls[0][0];
    expect(options.success_url).toBe(`https://unt.example.test/${locale}/shop/success?session_id={CHECKOUT_SESSION_ID}`);
    expect(options.cancel_url).toBe(`https://unt.example.test/${locale}/shop/the-s-corp-playbook#product-purchase`);
});

it("rejects an untrusted return target before creating a Stripe session", async () => {
    const { POST } = await import("./route");
    expect((await POST(request("//evil.example.test"))).status).toBe(400);
    expect((await POST(request("es", "https://evil.example.test/checkout"))).status).toBe(400);
    expect(createSession).not.toHaveBeenCalled();
});

it.each([0, false, "", null, {}])("rejects a supplied invalid locale %j", async (locale) => {
    const { POST } = await import("./route");
    expect((await POST(request(locale))).status).toBe(400);
    expect(createSession).not.toHaveBeenCalled();
});

it.each(["{", JSON.stringify({ items: [null] }), JSON.stringify({ items: [{ slug: "book", productId: "product-1", quantity: 1, editionId: {} }] })])("rejects malformed carts before contacting Stripe", async body => {
    const { POST } = await import("./route");
    const response = await POST(new Request("https://unt.example.test/api/shop/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body }) as NextRequest);
    expect(response.status).toBe(400);
    expect(createSession).not.toHaveBeenCalled();
});

it("rejects oversized request bodies before contacting Stripe", async () => {
    const { POST } = await import("./route");
    const response = await POST(new Request("https://unt.example.test/api/shop/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "x".repeat(32_769) }) as NextRequest);
    expect(response.status).toBe(413);
    expect(createSession).not.toHaveBeenCalled();
});

it("sets a secure buyer receipt cookie and signs versioned server order metadata", async () => {
    const { POST } = await import("./route");
    const response = await POST(request("en"));
    expect(response.headers.get("set-cookie")).toContain("HttpOnly; Secure; SameSite=Lax");
    expect(createSession.mock.calls[0][0].metadata).toMatchObject({ items_version: "1", items_signature: expect.stringMatching(/^[a-f0-9]{64}$/) });
});

it("keeps independent buyer proofs for simultaneous checkout tabs", async () => {
    createSession.mockResolvedValueOnce({ id: "cs_test_firstTab", url: "https://checkout.stripe.test/first" }).mockResolvedValueOnce({ id: "cs_test_secondTab", url: "https://checkout.stripe.test/second" });
    const { POST } = await import("./route");
    const responses = await Promise.all([POST(request("en")), POST(request("en"))]);
    const cookies = responses.map(response => response.headers.get("set-cookie")!);
    expect(cookies.every(cookie => cookie.startsWith("__Host-unt_shop_receipt_"))).toBe(true);
    expect(cookies[0].split("=")[0]).not.toBe(cookies[1].split("=")[0]);
});

it("rejects duplicate rows that exceed the canonical edition quantity before checkout", async () => {
    const { POST } = await import("./route");
    const response = await POST(request("en", undefined, { items: [line, line].map(item => ({ ...item, quantity: 60 })) }));
    expect(response.status).toBe(409);
    expect(createSession).not.toHaveBeenCalled();
});

it.each([{ currency: "cad" }, { unit_amount: 1 }, { active: false }, { type: "recurring" }, { product: "prod_another" }, { product: { id: "prod_fixture", active: false } }, { tax_behavior: "inclusive" }, { transform_quantity: { divide_by: 2 } }])("rejects a mismatched Stripe offer %j", async mismatch => {
    retrievePrice.mockResolvedValue({ id: "price_test", product: { id: "prod_fixture", active: true }, tax_behavior: "exclusive", active: true, type: "one_time", currency: "usd", unit_amount: 2900, ...mismatch });
    const { POST } = await import("./route");
    expect((await POST(request("en"))).status).toBe(409);
    expect(createSession).not.toHaveBeenCalled();
});

it.each([undefined, 2700])("returns an authoritative quote for a stale price (%s) before any payment session", async expectedUnitAmount => {
    const { POST } = await import("./route");
    const response = await POST(request("es", undefined, { items: [{ ...line, expectedUnitAmount }] }));
    expect(response.status).toBe(409);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toMatchObject({ code: "CART_REQUOTE", quote: { currency: "USD", items: [{ productId: line.productId, slug, editionId: "bundle", quantity: 1, unitAmount: 2900 }] } });
    expect(createSession).not.toHaveBeenCalled();
});

it("does not redirect to a CMS buyLink for a stale legacy offer", async () => {
    fixtures.fetch.mockResolvedValue([{ _id: line.productId, slug, buyLink: "https://example.test/buy", price: 29, stripePriceId: "price_test" }]);
    const { POST } = await import("./route");
    const response = await POST(request("en"));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "OFFER_UNAVAILABLE", item: { productId: line.productId, slug, editionId: "bundle" } });
    expect(retrievePrice).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
});

it("supplies the same native Stripe idempotency key and parameters after an ambiguous timeout", async () => {
    createSession.mockRejectedValueOnce(new Error("Fixture timeout"));
    const { POST } = await import("./route");
    const requestId = randomUUID();
    expect((await POST(request("en", undefined, { requestId }))).status).toBe(500);
    expect((await POST(request("en", undefined, { requestId }))).status).toBe(200);
    expect(createSession.mock.calls[0]).toEqual(createSession.mock.calls[1]);
    expect(createSession.mock.calls[0][1]).toEqual({ idempotencyKey: `unt-shop-checkout:${requestId}` });
});

it.each(["SCORP_CHECKOUT_ENABLED", "SCORP_CHECKOUT_SHIPPING", "SHOP_PRINT_OWNER"])("blocks the bundle without %s", async key => {
    vi.stubEnv(key, "");
    const { POST } = await import("./route");
    expect((await POST(request("en"))).status).toBe(409);
    expect(fixtures.fetch).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
});

it.each(["en", "es"])("rejects legacy, mixed and multiple purchases before CMS lookup in %s", async locale => {
    const { POST } = await import("./route");
    for (const items of [[{ ...line, slug: "the-restaurant-profit-blueprint" }], [line, { ...line, slug: CONSTRUCTION_BLUEPRINT_SLUG }], [{ ...line, quantity: 2 }]]) {
        expect((await POST(request(locale, undefined, { items }))).status).toBe(409);
    }
    expect(fixtures.fetch).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
});

it("blocks a bundle when private files are missing", async () => {
    fixtures.assets.mockResolvedValue(false);
    const { POST } = await import("./route");
    expect((await POST(request("en"))).status).toBe(409);
    expect(retrievePrice).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
});

it.each(["en", "es"])("signs a $29 plus $5 S-Corp bundle in %s and keeps Blueprint disabled", async locale => {
    const { POST } = await import("./route");
    expect((await POST(request(locale, undefined, { items: [{ ...line, slug: CONSTRUCTION_BLUEPRINT_SLUG }] }))).status).toBe(409);
    expect((await POST(request(locale))).status).toBe(200);
    expect(createSession).toHaveBeenCalledTimes(1);
    const [session] = createSession.mock.calls[0];
    expect(session).toMatchObject({
        locale, line_items: [{ price: edition.stripePriceId, quantity: 1 }],
        automatic_tax: { enabled: true },
        shipping_address_collection: { allowed_countries: ["US", "CA"] },
        shipping_options: [{ shipping_rate_data: { tax_behavior: "exclusive", fixed_amount: { amount: 500, currency: "usd" } } }],
    });
    expect(parseCheckoutItemsMetadata(session.metadata)).toMatchObject([{
        s: slug, e: edition._key, t: "bundle", sh: true, pr: edition.stripePriceId, sp: edition.stripeProductId, q: 1,
        unit: 2900, ship: 500, policy: "bundle-flat5-v1", lang: locale, editionLang: "en", owner: "fixture-operator",
    }]);
    expect(validOrderMetadataSignature(session.metadata, "fixture_secret")).toBe(true);
});
