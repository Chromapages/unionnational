import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { classifyFulfillment, requiresShippingForFulfillment } from "./commerce";
import { verifiedBookEditions } from "./verified-offers";

vi.mock("@/lib/config/env", () => ({
    getEnv: (key: string) => process.env[key], publicEnv: { sanityDataset: "production" },
}));

const slug = "the-s-corp-playbook";
const approval = { slug, editionId: "bundle", unitAmount: 2950, format: "bundle", language: "es", shipping: "included-us-ca", stripePriceId: "price_Fixture", stripeProductId: "prod_Fixture" };
const edition = { _key: "bundle", name: { en: "Bundle", es: "Impreso, digital y audio" }, format: "bundle", language: "es", price: 29.50, stripePriceId: "price_Fixture", stripeProductId: "prod_Fixture" };

beforeEach(() => {
    for (const [key, value] of Object.entries({
        STRIPE_SECRET_KEY: "fixture", STRIPE_WEBHOOK_SECRET: "fixture",
        SHOP_PAYMENTS_ENABLED: "true", SANITY_PAYMENT_PROJECT_ID: "private-fixture",
        SANITY_PAYMENT_DATASET: "payments-fixture", SANITY_PAYMENT_AUTH_TOKEN: "fixture",
        SHOP_RECEIPT_SIGNING_SECRET: "fixture-only-distinct-receipt-signing-secret",
        SANITY_PAYMENT_PRIVATE_CONFIRMED: "true", SANITY_PAYMENT_MIGRATION_CONFIRMED: "true",
        GHL_SHOP_PURCHASE_WEBHOOK_URL: "https://receiver.example.test/order",
        GHL_SHOP_FULFILLMENT_ALLOWED_HOSTS: "receiver.example.test", GHL_SHOP_FULFILLMENT_CONTRACT_CONFIRMED: "true",
        GHL_SHOP_FULFILLMENT_SECRET: "fixture-only-32-character-minimum-secret",
        SHOP_VERIFIED_OFFERS: JSON.stringify([approval]),
    })) vi.stubEnv(key, value);
});
afterEach(() => vi.unstubAllEnvs());

it.each([undefined, "false", "TRUE"])("withholds approved offers until payments are explicitly enabled (%s)", enabled => {
    vi.stubEnv("SHOP_PAYMENTS_ENABLED", enabled);
    expect(verifiedBookEditions({ slug, editions: [edition] }, "en")).toEqual([]);
});

it("uses explicit bundle format ahead of localized labels that mention audio", () => {
    const fulfillment = classifyFulfillment("bundle", edition.name.es);
    expect(fulfillment).toBe("bundle");
    expect(requiresShippingForFulfillment(fulfillment)).toBe(true);
    expect(classifyFulfillment("digital", "Printed companion and audio")).toBe("digital");
});

it("localizes labels without changing the explicitly approved edition language", () => {
    const product = { slug, editions: [edition, { ...edition, _key: "unchecked" }] };
    expect(verifiedBookEditions(product, "es")).toEqual([expect.objectContaining({ id: "bundle", name: edition.name.es, unitAmount: 2950, format: "bundle" })]);
    expect(verifiedBookEditions(product, "en")).toEqual([expect.objectContaining({ id: "bundle", name: "Bundle", language: "es", unitAmount: 2950 })]);
});

it.each([{ price: 39 }, { format: "audio" }, { language: "en" }, { stripePriceId: "price_Other" }, { stripeProductId: "prod_Other" }])("withholds a drifting catalog edition %j", drift => {
    expect(verifiedBookEditions({ slug, editions: [{ ...edition, ...drift }] }, "es")).toEqual([]);
});

it.each(["", "{broken", JSON.stringify([approval, approval]), JSON.stringify([{ ...approval, shipping: undefined }])])("fails closed on absent, duplicate or invalid approvals", raw => {
    vi.stubEnv("SHOP_VERIFIED_OFFERS", raw);
    expect(verifiedBookEditions({ slug, editions: [edition] }, "es")).toEqual([]);
});

it("withholds ambiguous CMS editions, and fails closed without fulfillment even if the price is approved", () => {
    expect(verifiedBookEditions({ slug, editions: [edition, edition] }, "es")).toEqual([]);
    vi.stubEnv("GHL_SHOP_FULFILLMENT_CONTRACT_CONFIRMED", "false");
    expect(verifiedBookEditions({ slug, editions: [edition] }, "es")).toEqual([]);
});
