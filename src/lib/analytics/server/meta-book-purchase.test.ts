import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { issueReceiptCookie, purchaseReference } from "@/lib/shop/payment-security";
import { META_CONSENT_TTL_MS, META_EXPANSION_COOKIE, META_EXPANSION_GRANT_HEADER } from "../meta-lead-grant";
import { claimMetaBookPurchase, readBookPurchaseConsent, recordVerifiedMetaBookPayment } from "./meta-book-purchase";

const { store } = vi.hoisted(() => ({ store: new Map<string, unknown>() }));
vi.mock("@upstash/redis", () => ({
    Redis: class {
        async get(key: string) { return store.get(key) ?? null; }
        async set(key: string, value: unknown, options: { nx: boolean }) {
            if (options.nx && store.has(key)) return null;
            store.set(key, value);
            return "OK";
        }
    },
}));

const origin = "https://fixture.test";
const sessionId = "cs_test_public_book";
const secret = "synthetic-receipt-only-secret-0123456789";
const reference = purchaseReference(sessionId, secret);
const books = ["the-proactive-cfo-solution"];
const paid = { id: sessionId, currency: "usd", amount_total: 2900, livemode: false };

function request(grant: string, override?: HeadersInit) {
    return new Request(`${origin}/api/analytics/meta/purchase/claim`, {
        method: "POST",
        headers: {
            Origin: origin, "Sec-Fetch-Site": "same-origin", Cookie: `${META_EXPANSION_COOKIE}=${grant}`,
            [META_EXPANSION_GRANT_HEADER]: grant, ...override,
        },
    });
}

const newGrant = () => `${randomUUID()}.${Date.now() + META_CONSENT_TTL_MS}`;
const now = () => Math.floor(Date.now() / 1_000);

beforeEach(() => {
    store.clear();
    const env = {
        META_BOOK_PURCHASE_ENABLED: "true", META_TRACKING_ENABLED: "true", META_PRIVACY_APPROVED: "true",
        META_PROVIDER_SETTINGS_CONFIRMED: "true", META_PIXEL_ID: "100000000000001", META_APPROVED_ORIGIN: origin,
        META_APPROVED_PAGE_KEYS: "/en/contact", UPSTASH_REDIS_REST_URL: "https://redis.example.test",
        UPSTASH_REDIS_REST_TOKEN: "fixture", SHOP_RECEIPT_SIGNING_SECRET: secret, STRIPE_WEBHOOK_SECRET: "whsec_fixture",
    };
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
});
afterEach(() => vi.unstubAllEnvs());

describe("Meta paid book receipt", () => {
    it("waits for a verified payment and delivers the exact total to only one concurrent claim", async () => {
        const browser = request(newGrant());
        const proof = issueReceiptCookie(sessionId, secret, now(), readBookPurchaseConsent(browser, books));
        expect(await claimMetaBookPurchase(browser, reference, proof)).toBe("pending");
        await recordVerifiedMetaBookPayment(paid, books, now());
        await recordVerifiedMetaBookPayment({ ...paid, amount_total: 3200 }, books, now());
        expect(await Promise.all([
            claimMetaBookPurchase(browser, reference, proof),
            claimMetaBookPurchase(browser, reference, proof),
        ])).toEqual(expect.arrayContaining([{ amount: 2900, currency: "USD" }, null]));
    });

    it("requires the original grant, guest proof, exact origin, and an approved paid book", async () => {
        const grant = newGrant(), browser = request(grant);
        const proof = issueReceiptCookie(sessionId, secret, now(), readBookPurchaseConsent(browser, books));
        await recordVerifiedMetaBookPayment(paid, ["unapproved"], now());
        expect(await claimMetaBookPurchase(browser, reference, proof)).toBe("pending");
        await recordVerifiedMetaBookPayment(paid, books, now());
        expect(await claimMetaBookPurchase(request(newGrant()), reference, proof)).toBeNull();
        expect(await claimMetaBookPurchase(request(grant, { Cookie: "" }), reference, proof)).toBeNull();
        expect(await claimMetaBookPurchase(request(grant, { Origin: "https://other.test" }), reference, proof)).toBeNull();
        expect(await claimMetaBookPurchase(browser, reference, issueReceiptCookie(sessionId, secret))).toBeNull();
        expect(await claimMetaBookPurchase(browser, reference, undefined)).toBeNull();
        vi.stubEnv("META_BOOK_PURCHASE_ENABLED", "false");
        expect(await claimMetaBookPurchase(browser, reference, proof)).toBeNull();
    });

    it("does not claim a payment that predates the grant", async () => {
        const browser = request(newGrant());
        const proof = issueReceiptCookie(sessionId, secret, now(), readBookPurchaseConsent(browser, books));
        await recordVerifiedMetaBookPayment(paid, books, now() - 10);
        expect(await claimMetaBookPurchase(browser, reference, proof)).toBeNull();
    });
});
