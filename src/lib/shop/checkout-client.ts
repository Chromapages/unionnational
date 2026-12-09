import type { CartLineItem, CheckoutCartItemPayload } from "@/lib/shop/types";
import { getMetaExpansionGrant } from "@/lib/analytics/meta-consent";
import { META_EXPANSION_GRANT_HEADER } from "@/lib/analytics/meta-lead-grant";

type CartOffer = Pick<CheckoutCartItemPayload, "productId" | "editionId" | "slug">;
export type CheckoutQuote = { currency: "USD"; items: (CartOffer & { quantity: number; unitAmount: number })[] };

export interface CheckoutResult {
    ok: boolean;
    redirectUrl?: string;
    quote?: CheckoutQuote;
    item?: CartOffer;
    code?: string;
}

const attemptStorageKey = "unt-shop-checkout-attempt:v1";
let attempt: { cart: string; id: string; expiresAt: number } | undefined;

function checkoutAttempt(cart: string) {
    if (!attempt) {
        try {
            const stored = JSON.parse(sessionStorage.getItem(attemptStorageKey) ?? "null");
            if (stored?.cart === cart && typeof stored.id === "string"
                && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(stored.id)
                && Number.isSafeInteger(stored.expiresAt)) attempt = stored;
        } catch { /* Storage can be unavailable; retry still works in the current document. */ }
    }
    if (attempt?.cart !== cart) {
        // Stripe retains idempotency keys for at least 24 hours. Never silently rotate an ambiguous attempt.
        attempt = { cart, id: crypto.randomUUID(), expiresAt: Date.now() + 23 * 60 * 60_000 };
        try { sessionStorage.setItem(attemptStorageKey, JSON.stringify(attempt)); } catch { /* Optional persistence. */ }
    }
    return attempt;
}

export function beginCheckout(items: CartLineItem[], locale?: string): Promise<CheckoutResult> {
    if (!items.length) return Promise.resolve({ ok: false, code: "EMPTY_CART" });
    return submitCheckout(items.map(({ productId, editionId, slug, quantity, price }) => ({
        productId, editionId, slug, quantity, expectedUnitAmount: Math.round(price * 100),
    })), locale);
}

export async function submitCheckout(items: CheckoutCartItemPayload[], locale = document.documentElement.lang): Promise<CheckoutResult> {
    const payload = { items, locale: locale === "es" ? "es" : "en" };
    const cart = JSON.stringify(payload);
    const request = checkoutAttempt(cart);
    if (request.expiresAt <= Date.now()) return { ok: false, code: "CHECKOUT_ATTEMPT_CONFLICT" };
    const grant = getMetaExpansionGrant();
    const response = await fetch("/api/shop/checkout", {
        method: "POST",
        signal: AbortSignal.timeout(30_000),
        headers: { "Content-Type": "application/json", ...(grant && { [META_EXPANSION_GRANT_HEADER]: grant }) },
        body: JSON.stringify({ ...payload, requestId: request.id }),
    });
    const result = await response.json() as CheckoutResult;
    if (attempt === request && response.status >= 400 && response.status < 500 && response.status !== 429 && result.code !== "CHECKOUT_ATTEMPT_CONFLICT") {
        attempt = undefined;
        try { sessionStorage.removeItem(attemptStorageKey); } catch { /* Optional persistence. */ }
    }
    if (result.ok) {
        try {
            const url = new URL(result.redirectUrl ?? "");
            if (response.ok && url.origin === "https://checkout.stripe.com" && !url.username && !url.password) {
                if (attempt === request) {
                    attempt = undefined;
                    try { sessionStorage.removeItem(attemptStorageKey); } catch { /* Optional persistence. */ }
                }
                return { ...result, redirectUrl: url.href };
            }
        } catch { /* A missing or malformed redirect is not a successful checkout. */ }
        return { ok: false, code: "CHECKOUT_ERROR" };
    }
    return result;
}

export function quotePrices(quote: CheckoutQuote | undefined, items: CartLineItem[]): ReadonlyMap<string, number> | null {
    if (quote?.currency !== "USD" || !Array.isArray(quote.items) || quote.items.length !== items.length) return null;
    const prices = new Map<string, number>();
    let subtotal = 0;
    for (const [index, item] of items.entries()) {
        const next = quote.items[index];
        if (!next || next.productId !== item.productId || next.editionId !== item.editionId || next.slug !== item.slug
            || next.quantity !== item.quantity || !Number.isSafeInteger(next.unitAmount) || next.unitAmount <= 0
            || !Number.isSafeInteger(subtotal += next.unitAmount * item.quantity) || prices.has(item.id)) return null;
        prices.set(item.id, next.unitAmount);
    }
    return prices;
}
