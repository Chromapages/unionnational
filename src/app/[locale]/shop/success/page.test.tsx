import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { issueReceiptCookie, purchaseReference, shopOrderHash } from "@/lib/shop/payment-security";
import { orderMetadataSignature } from "@/lib/shop/fulfillment";
import { buildCheckoutItemsMetadata } from "@/lib/shop/order-metadata";

const retrieve = vi.fn();
const listLineItems = vi.fn();
const completedCart = vi.hoisted(() => vi.fn());
let proof: string | undefined;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => proof ? { value: proof } : undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/config/env", () => ({ getEnv: () => "fixture-webhook-secret" }));
vi.mock("@/lib/security/rate-limiter", () => ({ getClientIdentifier: () => "fixture", checkRateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/security/lead-ingress", () => ({ leadRequesterKey: () => "fixture" }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`REDIRECT:${url}`); } }));
vi.mock("@/lib/stripe", () => ({ getStripe: () => ({ checkout: { sessions: { retrieve, listLineItems } } }) }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string, values?: Record<string, string | number>) => values ? `${key}: ${Object.values(values).join(" × ")}` : key }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ children, href }: React.PropsWithChildren<{ href: string }>) => <a href={href}>{children}</a> }));
vi.mock("@/components/shop/ClearCartAfterPurchase", () => ({ ClearCartAfterPurchase: (props: unknown) => { completedCart(props); return <span data-cart-cleared />; } }));

const secret = "fixture-independent-current-receipt-key";
const oldSecret = "fixture-independent-previous-receipt-key";
const purchased = [{ p: "book", s: "book", e: "digital", t: "digital", sh: false, pr: "price_Book", q: 2 }];
const verifiedMetadata = {
    order_source: "unt_bookstore", fulfillment_status: "pending",
    ...buildCheckoutItemsMetadata(purchased),
    items_signature: orderMetadataSignature(purchased, "fixture-webhook-secret"),
};
const lineItems = { has_more: false, data: [{ id: "li_book", price: { id: "price_Book", unit_amount: 2400 }, currency: "usd", description: "Verified shop book", quantity: 2, amount_total: 4800 }] };
const paidSession = {
    id: "cs_test_order", mode: "payment", payment_status: "paid", status: "complete",
    amount_subtotal: 4800, amount_total: 5025, currency: "usd",
    total_details: { amount_discount: 100, amount_shipping: 125, amount_tax: 200 },
    metadata: verifiedMetadata, line_items: lineItems,
};

const page = async (sessionId?: string, signingKey = secret, locale = "en") => {
    const { default: ShopSuccessPage } = await import("./page");
    proof = sessionId ? issueReceiptCookie(sessionId, signingKey) : undefined;
    return renderToStaticMarkup(await ShopSuccessPage({ params: Promise.resolve({ locale }), searchParams: Promise.resolve({ receipt: sessionId ? purchaseReference(sessionId, signingKey) : undefined }) }));
};

describe("shop success payment states", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.stubEnv("SHOP_PAYMENTS_ENABLED", "true");
        vi.stubEnv("SHOP_RECEIPT_SIGNING_SECRET", secret);
        vi.stubEnv("SHOP_RECEIPT_SIGNING_SECRET_PREV", undefined);
        retrieve.mockResolvedValue(paidSession);
    });
    afterEach(() => vi.unstubAllEnvs());

    it.each(["en", "es"])("redirects disabled %s receipts before reading buyer data or contacting Stripe", async locale => {
        vi.stubEnv("SHOP_PAYMENTS_ENABLED", undefined);
        const { default: ShopSuccessPage } = await import("./page");
        const readSearch = vi.fn(() => { throw new Error("Disabled receipt read buyer data"); });
        const searchParams = { then: readSearch } as unknown as Promise<{ session_id?: string }>;
        await expect(ShopSuccessPage({ params: Promise.resolve({ locale }), searchParams })).rejects.toThrow(`REDIRECT:/${locale}/contact`);
        expect(readSearch).not.toHaveBeenCalled();
        expect(retrieve).not.toHaveBeenCalled();
        expect(listLineItems).not.toHaveBeenCalled();
    });

    it("leaves the cart untouched when no session can be verified", async () => {
        const html = await page();
        expect(html).toContain("missingTitle");
        expect(html).toContain('id="main-content"');
        expect(html).not.toContain("data-cart-cleared");
    });

    it("keeps unpaid and expired sessions out of the purchase state", async () => {
        retrieve.mockResolvedValueOnce({ ...paidSession, payment_status: "unpaid", status: "open" });
        const unpaid = await page("cs_test_order");
        expect(unpaid).toContain("pendingTitle");
        expect(unpaid).not.toContain("data-cart-cleared");
        expect(unpaid).toContain("tryAgain");
        expect(unpaid).not.toContain("returnCart");
        retrieve.mockResolvedValueOnce({ ...paidSession, payment_status: "unpaid", status: "expired" });
        const expired = await page("cs_test_order");
        expect(expired).toContain("expiredTitle");
        expect(expired).toContain("returnCart");
    });

    it("itemizes only a complete paid session and reconciles its purchased cart lines", async () => {
        const html = await page("cs_test_order");
        expect(html).toContain("paidTitle");
        expect(html).toContain("fulfillmentPending");
        expect(html).toContain("data-cart-cleared");
        expect(html).toContain("receiptItem: Verified shop book × 2");
        expect(html).toContain("$24.00");
        expect(html).toContain("$50.25");
        expect(html).toContain("receiptTax");
        expect(html).toContain("receiptDiscount");
        expect(html).toContain("receiptShipping");
        expect(html).toContain(`order_${shopOrderHash("cs_test_order")}`);
        expect(html).not.toContain(purchaseReference("cs_test_order", secret));
        expect(html).not.toContain("cs_test_order");
        const { metadata } = await import("./page");
        expect(metadata.robots).toEqual({ index: false, follow: false });
    });

    it("does not clear the cart for an unrelated paid checkout", async () => {
        retrieve.mockResolvedValueOnce({
            id: "cs_test_other", payment_status: "paid", status: "complete", metadata: { order_source: "another_flow" },
        });
        const html = await page("cs_test_other");
        expect(html).toContain("missingTitle");
        expect(html).not.toContain("data-cart-cleared");
    });

    it("reconciles paid line quantities before changing the cart", async () => {
        await page("cs_test_order");
        expect(completedCart).toHaveBeenCalledWith({
            sessionId: expect.stringMatching(/^order_[a-f0-9]{32}$/), purchasedItems: [{ productId: "book", editionId: "digital", quantity: 2 }],
        });
        completedCart.mockClear();
        retrieve.mockResolvedValueOnce({ ...paidSession, metadata: { ...verifiedMetadata, items_signature: "0".repeat(64) } });
        expect(await page("cs_test_order")).toContain("paidTitle");
        expect(completedCart).not.toHaveBeenCalled();
        retrieve.mockResolvedValueOnce({ ...paidSession, line_items: { ...lineItems, data: [{ ...lineItems.data[0], quantity: 1 }] } });
        await page("cs_test_order");
        expect(completedCart).not.toHaveBeenCalled();
    });

    it("loads full line items when expansion is incomplete", async () => {
        retrieve.mockResolvedValueOnce({ ...paidSession, line_items: { has_more: true, data: [] } });
        listLineItems.mockResolvedValue(lineItems);
        expect(await page("cs_test_order")).toContain("Verified shop book");
        expect(listLineItems).toHaveBeenCalledWith("cs_test_order", { limit: 100 });
    });

    it("separates a retryable provider outage from a missing order without leading back to payment", async () => {
        retrieve.mockRejectedValueOnce({ statusCode: 503 });
        const html = await page("cs_test_order", secret, "es");
        expect(html).toContain("temporaryErrorTitle");
        expect(html).toContain(`/es/shop/success?receipt=${purchaseReference("cs_test_order", secret)}`);
        expect(html).not.toContain("returnCart");
        expect(html).not.toContain("data-cart-cleared");
        retrieve.mockRejectedValueOnce({ statusCode: 404 });
        const missing = await page("cs_test_order");
        expect(missing).toContain("missingTitle");
        expect(missing).not.toContain("tryAgain");
        expect(missing).not.toContain("returnCart");
    });

    it("accepts a previous key during rotation and rejects legacy webhook proof", async () => {
        vi.stubEnv("SHOP_RECEIPT_SIGNING_SECRET_PREV", oldSecret);
        expect(await page("cs_test_order", oldSecret)).toContain("paidTitle");
        expect(await page("cs_test_order", secret)).toContain("paidTitle");
        expect(completedCart.mock.calls[0][0].sessionId).toEqual(completedCart.mock.calls[1][0].sessionId);
        vi.stubEnv("SHOP_RECEIPT_SIGNING_SECRET_PREV", undefined);
        expect(await page("cs_test_order", oldSecret)).toContain("missingTitle");
        expect(await page("cs_test_order", "fixture-webhook-secret")).toContain("missingTitle");
        expect(retrieve).toHaveBeenCalledTimes(2);
    });
    it("redirects raw session credentials before rendering any tracking HTML", async () => {
        const { default: ShopSuccessPage } = await import("./page");
        const id = "cs_test_redirect";
        proof = issueReceiptCookie(id, secret);
        await expect(ShopSuccessPage({ params: Promise.resolve({ locale: "es" }), searchParams: Promise.resolve({ session_id: id }) })).rejects.toThrow(`REDIRECT:/es/shop/success?receipt=${purchaseReference(id, secret)}`);
        expect(retrieve).not.toHaveBeenCalled();
        proof = undefined;
        await expect(ShopSuccessPage({ params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({ session_id: "../../balance" }) })).rejects.toThrow("REDIRECT:/en/shop/success");
        expect(retrieve).not.toHaveBeenCalled();
        vi.stubEnv("SHOP_RECEIPT_SIGNING_SECRET_PREV", oldSecret);
        proof = issueReceiptCookie(id, oldSecret);
        await expect(ShopSuccessPage({ params: Promise.resolve({ locale: "es" }), searchParams: Promise.resolve({ session_id: id }) })).rejects.toThrow(`REDIRECT:/es/shop/success?receipt=${purchaseReference(id, oldSecret)}`);
        expect(retrieve).not.toHaveBeenCalled();
    });
    it("does not call Stripe when another browser has only a receipt reference", async () => {
        const { default: ShopSuccessPage } = await import("./page");
        proof = undefined;
        const html = renderToStaticMarkup(await ShopSuccessPage({ params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({ receipt: purchaseReference("cs_test_otherBuyer", secret) }) }));
        expect(html).toContain("missingTitle");
        expect(retrieve).not.toHaveBeenCalled();
    });
});
