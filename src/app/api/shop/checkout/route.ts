import { NextRequest } from "next/server";
import { readBookPurchaseConsent } from "@/lib/analytics/server/meta-book-purchase";
import { client } from "@/sanity/lib/client";
import { getStripe } from "@/lib/stripe";
import { getEnv, publicEnv } from "@/lib/config/env";
import { createApiHandler } from "@/lib/observability/api-handler";
import { checkRateLimit as checkRequestRateLimit } from "@/lib/security/rate-limiter";
import { leadRequesterKey } from "@/lib/security/lead-ingress";
import { incrementCounter, withLatencyAsync } from "@/lib/observability/request-metrics";
import { readLeadJson } from "@/lib/intake/shared";
import { buildCheckoutItemsMetadata } from "@/lib/shop/order-metadata";
import { getPaymentStorage } from "@/lib/shop/payment-storage";
import { paymentsEnabled } from "@/lib/shop/payments-enabled.mjs";
import { issueReceiptCookie, oldReceiptCookieNames, purchaseReference, receiptCookieName, receiptSigningSecrets, RECEIPT_TTL_SECONDS } from "@/lib/shop/payment-security";
import { orderMetadataSignature, fulfillmentConfiguration } from "@/lib/shop/fulfillment";
import { CONSTRUCTION_BLUEPRINT_PRICE, CONSTRUCTION_BLUEPRINT_SLUG, requiresShippingForFulfillment } from "@/lib/shop/commerce";
import { blueprintCheckoutConfiguration, blueprintCheckoutOffer } from "@/lib/shop/blueprint-checkout";
import { approvedShopOffers, verifiedBookEditions, type VerifiedBookEdition } from "@/lib/shop/verified-offers";
import {
    CHECKOUT_PRODUCTS_QUERY,
    validateCartItem,
    type CheckoutCartItemPayload,
    type ProductCheckoutRecord,
    type ResolvedCheckoutItem,
} from "@/lib/shop/checkout";

const CHECKOUT_RATE_LIMIT_MAX = 30;
const CHECKOUT_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function itemReference({ productId, slug, editionId }: CheckoutCartItemPayload) {
    return { productId, slug, editionId };
}

export async function POST(request: NextRequest) {
    if (!paymentsEnabled()) {
        return Response.json(
            { ok: false, code: "CHECKOUT_DISABLED", message: "Online checkout is currently disabled." },
            { status: 503, headers: { "Cache-Control": "no-store" } }
        );
    }
    const handler = createApiHandler(request, {
        module: "shop-checkout",
        rateLimitMax: CHECKOUT_RATE_LIMIT_MAX,
        rateLimitWindowMs: CHECKOUT_RATE_LIMIT_WINDOW_MS,
    });

    let quota;
    try {
        const identity = leadRequesterKey(request);
        const requester = identity === "anonymous" ? undefined : await checkRequestRateLimit(`shop-checkout:${identity}`, CHECKOUT_RATE_LIMIT_MAX, CHECKOUT_RATE_LIMIT_WINDOW_MS);
        quota = requester && !requester.success ? requester : await checkRequestRateLimit("shop-checkout:global", 120, CHECKOUT_RATE_LIMIT_WINDOW_MS);
    } catch (error) {
        handler.error("Checkout quota unavailable", error, { module: "shop-checkout" });
        return handler.json({ ok: false, code: "CHECKOUT_UNAVAILABLE", message: "Checkout is temporarily unavailable. Please try again shortly." }, { status: 503 });
    }
    const rateLimit = { limited: !quota.success, remaining: quota.remaining, resetAt: quota.resetTime };

    if (rateLimit.limited) {
        handler.log.warn("Checkout rate limit exceeded");
        incrementCounter("shop_checkout_rate_limited");
        return handler.json(
            { ok: false, code: "RATE_LIMITED", message: "Too many requests" },
            {
                status: 429,
                headers: handler.rateLimitHeaders(rateLimit.remaining, rateLimit.resetAt),
            }
        );
    }

    try {
        const json = await readLeadJson(request);
        if (!json.ok) return handler.json({ ok: false, code: json.status === 413 ? "REQUEST_TOO_LARGE" : "INVALID_JSON", message: json.error }, { status: json.status });
        const parsed: unknown = json.value;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return handler.json({ ok: false, code: "INVALID_CART", message: "Invalid cart." }, { status: 400 });
        }
        const body = parsed as { items?: CheckoutCartItemPayload[]; locale?: string; returnUrl?: string; requestId?: unknown };
        if ((body.locale !== undefined && body.locale !== "en" && body.locale !== "es") || body.returnUrl !== undefined) {
            return handler.json(
                { ok: false, code: "INVALID_RETURN_TARGET", message: "Invalid checkout return target." },
                { status: 400 }
            );
        }
        const locale = body.locale ?? "en";
        const items = body.items ?? [];

        if (!Array.isArray(items) || items.length === 0) {
            incrementCounter("shop_checkout_empty_cart");
            return handler.json(
                { ok: false, code: "EMPTY_CART", message: "Your cart is empty." },
                { status: 400, headers: handler.rateLimitHeaders(rateLimit.remaining, rateLimit.resetAt) }
            );
        }

        if (items.length > 100) return handler.json({ ok: false, code: "CART_TOO_LARGE", message: "Please check out with fewer distinct resources at a time." }, { status: 400 });
        if (typeof body.requestId !== "string" || !UUID_V4.test(body.requestId)) {
            return handler.json({ ok: false, code: "INVALID_CHECKOUT_ATTEMPT", message: "Invalid checkout attempt." }, { status: 400 });
        }
        const idempotencyKey = `unt-shop-checkout:${body.requestId.toLowerCase()}`;

        for (const item of items) {
            if (!validateCartItem(item) || !item.slug.trim() || !item.productId.trim()
                || (item.editionId !== undefined && (typeof item.editionId !== "string" || !item.editionId.trim()))
                || (item.expectedUnitAmount !== undefined && (!Number.isSafeInteger(item.expectedUnitAmount) || item.expectedUnitAmount < 0))) {
                incrementCounter("shop_checkout_invalid_item");
                return handler.json(
                    { ok: false, code: "INVALID_CART_ITEM", message: "One or more cart items are invalid." },
                    { status: 400, headers: handler.rateLimitHeaders(rateLimit.remaining, rateLimit.resetAt) }
                );
            }
        }

        const quantities = new Map<string, number>();
        let totalQuantity = 0;
        for (const item of items) {
            if (item.productId.length > 200 || item.slug.length > 200 || (item.editionId?.length ?? 0) > 200) return handler.json({ ok: false, code: "INVALID_CART_ITEM", message: "Invalid cart item." }, { status: 400 });
            totalQuantity += item.quantity;
        }
        if (totalQuantity > 200) return handler.json({ ok: false, code: "CART_TOO_LARGE", message: "Please reduce the quantities in your cart." }, { status: 400 });
        const unavailable = (item: CheckoutCartItemPayload) => handler.json({
            ok: false, code: "OFFER_UNAVAILABLE", message: "This offer is unavailable.", item: itemReference(item),
        }, { status: 409, headers: { "Cache-Control": "private, no-store" } });
        const approvals = approvedShopOffers();
        const hasBlueprint = items.some(item => item.slug === CONSTRUCTION_BLUEPRINT_SLUG);
        const blueprint = hasBlueprint ? blueprintCheckoutConfiguration() : undefined;
        if (hasBlueprint && (!blueprint || items.length !== 1 || items[0].quantity !== 1)) {
            return unavailable(items.find(item => item.slug === CONSTRUCTION_BLUEPRINT_SLUG)!);
        }
        if (!hasBlueprint && !approvals.size) return unavailable(items[0]);
        const slugs = [...new Set(items.map((item) => item.slug))];

        const products = await withLatencyAsync("shop_checkout_fetch_products_ms", async () => {
            return client.withConfig({ useCdn: false, perspective: "published" })
                .fetch<ProductCheckoutRecord[]>(CHECKOUT_PRODUCTS_QUERY, { slugs, locale }, { cache: "no-store" });
        });

        const productMap = new Map<string, ProductCheckoutRecord | null>();
        for (const product of products) productMap.set(product.slug, productMap.has(product.slug) ? null : product);
        const editionsBySlug = new Map<string, VerifiedBookEdition[]>();

        const lineItems: { price: string; quantity: number }[] = [];
        const resolvedItems: ResolvedCheckoutItem[] = [];

        for (const item of items) {
            const product = productMap.get(item.slug);
            if (!product || product._id !== item.productId || !item.editionId) return unavailable(item);
            const blueprintOffer = blueprint && blueprintCheckoutOffer(product, locale, blueprint);
            let editions = editionsBySlug.get(product.slug);
            if (!blueprint && !editions) {
                editions = verifiedBookEditions(product, locale, approvals);
                editionsBySlug.set(product.slug, editions);
            }
            const offer = blueprintOffer?.editionId === item.editionId && blueprint ? {
                id: blueprintOffer.editionId, name: "The Blueprint", format: "bundle" as const,
                stripePriceId: blueprint.priceId, stripeProductId: blueprint.productId, unitAmount: CONSTRUCTION_BLUEPRINT_PRICE * 100,
            } : editions?.find(edition => edition.id === item.editionId);
            if (!offer) return unavailable(item);
            const resolvedItem: ResolvedCheckoutItem = {
                productId: product._id, slug: product.slug, title: product.title,
                editionId: offer.id, editionName: offer.name, format: offer.format, fulfillmentType: offer.format,
                requiresShipping: requiresShippingForFulfillment(offer.format),
                stripePriceId: offer.stripePriceId, stripeProductId: offer.stripeProductId,
                expectedAmount: offer.unitAmount, quantity: item.quantity,
            };

            const canonicalKey = `${resolvedItem.productId}:${resolvedItem.editionId}`;
            const quantity = (quantities.get(canonicalKey) ?? 0) + item.quantity;
            if (quantity > 99) return handler.json({ ok: false, code: "INVALID_CART_ITEM", message: "This quantity is unavailable." }, { status: 400 });
            quantities.set(canonicalKey, quantity);
            lineItems.push({ price: resolvedItem.stripePriceId, quantity: item.quantity });
            resolvedItems.push(resolvedItem);
        }

        const baseUrl = publicEnv.baseUrl;
        const requiresShipping = resolvedItems.some((item) => item.requiresShipping);

        const webhookSecret = getEnv("STRIPE_WEBHOOK_SECRET");
        const [receiptSecret] = receiptSigningSecrets();
        try {
            if (!receiptSecret || !webhookSecret) throw new Error("Receipt or webhook configuration unavailable");
            getPaymentStorage();
            fulfillmentConfiguration(getEnv("GHL_SHOP_PURCHASE_WEBHOOK_URL"));
        } catch {
            return handler.json({ ok: false, code: "CHECKOUT_UNAVAILABLE", message: "Checkout is temporarily unavailable. Please contact us." }, { status: 503 });
        }
        const metadataItems = resolvedItems.map((item, index) => ({
            p: item.productId,
            s: item.slug,
            e: item.editionId,
            ce: items[index].editionId ?? null,
            n: item.editionName?.slice(0, 200),
            f: item.format?.slice(0, 200),
            t: item.fulfillmentType,
            sh: item.requiresShipping,
            pr: item.stripePriceId,
            q: item.quantity,
        }));
        const orderItemsMetadata = buildCheckoutItemsMetadata(metadataItems);

        if (!orderItemsMetadata) {
            incrementCounter("shop_checkout_cart_too_large");
            return handler.json(
                { ok: false, code: "CART_TOO_LARGE", message: "Please check out with fewer distinct resources at a time." },
                { status: 400, headers: handler.rateLimitHeaders(rateLimit.remaining, rateLimit.resetAt) }
            );
        }


        const stripe = getStripe();
        const prices = new Map(await Promise.all([...new Set(resolvedItems.map(item => item.stripePriceId))].map(async id => [id, await stripe.prices.retrieve(id)] as const)));
        for (const [index, item] of resolvedItems.entries()) {
            const price = prices.get(item.stripePriceId)!;
            if (!price.active || price.type !== "one_time" || price.currency !== "usd"
                || price.unit_amount !== item.expectedAmount || (typeof price.product === "string" ? price.product : price.product.id) !== item.stripeProductId) {
                return unavailable(items[index]);
            }
        }
        if (resolvedItems.some((item, index) => item.expectedAmount !== items[index].expectedUnitAmount)) {
            return handler.json({
                ok: false, code: "CART_REQUOTE",
                quote: { currency: "USD", items: resolvedItems.map((item, index) => ({
                    ...itemReference(items[index]), quantity: item.quantity, unitAmount: item.expectedAmount,
                })) },
            }, { status: 409, headers: { "Cache-Control": "private, no-store" } });
        }

        const session = await withLatencyAsync("shop_checkout_create_session_ms", async () => {
            return stripe.checkout.sessions.create({
                payment_method_types: ["card"],
                line_items: lineItems,
                mode: "payment",
                success_url: `${baseUrl}/${locale}/shop/success?session_id={CHECKOUT_SESSION_ID}`,
                cancel_url: blueprint ? `${baseUrl}/${locale}/construction/profit-blueprint#book-sales` : `${baseUrl}/${locale}/shop/cart?checkout=cancelled`,
                locale,
                adaptive_pricing: { enabled: false },
                ...(requiresShipping ? {
                    shipping_options: [{ shipping_rate_data: {
                        type: "fixed_amount",
                        fixed_amount: { amount: 0, currency: "usd" },
                        display_name: locale === "es" ? "Envío estándar incluido" : "Standard shipping included",
                    } }],
                    shipping_address_collection: {
                        allowed_countries: ["US", "CA"],
                    },
                } : {}),
                metadata: {
                    order_source: "unt_bookstore",
                    fulfillment_status: "pending",
                    has_physical: String(requiresShipping),
                    has_digital: String(resolvedItems.some((item) => item.fulfillmentType === "digital" || item.fulfillmentType === "audio" || item.fulfillmentType === "bundle")),
                    item_count: String(resolvedItems.reduce((count, item) => count + item.quantity, 0)),
                    ...orderItemsMetadata,
                    items_signature: orderMetadataSignature(metadataItems, webhookSecret),
                },
            }, { idempotencyKey });
        }, { module: "shop-checkout" });

        incrementCounter("shop_checkout_session_created");
        const response = handler.json(
            {
                ok: true,
                redirectUrl: session.url,
                code: "STRIPE_CHECKOUT_SESSION_CREATED",
                message: "Redirecting to secure checkout.",
            },
            { headers: handler.rateLimitHeaders(rateLimit.remaining, rateLimit.resetAt) }
        );
        const name = receiptCookieName(purchaseReference(session.id, receiptSecret))!;
        const metaConsent = readBookPurchaseConsent(request, resolvedItems.map(item => item.slug));
        const cookie = issueReceiptCookie(session.id, receiptSecret, undefined, metaConsent);
        for (const stale of oldReceiptCookieNames(request.headers.get("cookie"), name)) response.headers.append("Set-Cookie", `${stale}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
        response.headers.append("Set-Cookie", `${name}=${cookie}; Path=/; Max-Age=${RECEIPT_TTL_SECONDS}; HttpOnly; Secure; SameSite=Lax`);
        response.headers.set("Cache-Control", "private, no-store");
        return response;
    } catch (error: unknown) {
        if (error && typeof error === "object" && "type" in error && error.type === "StripeIdempotencyError"
            && (!("code" in error) || error.code !== "idempotency_key_in_use")) {
            return handler.json({
                ok: false, code: "CHECKOUT_ATTEMPT_CONFLICT", message: "This checkout attempt cannot be reused.",
            }, { status: 409, headers: { "Cache-Control": "private, no-store" } });
        }
        handler.error("Stripe checkout error", error, { module: "shop-checkout" });
        incrementCounter("shop_checkout_error");
        return handler.json(
            { ok: false, code: "CHECKOUT_ERROR", message: "An error occurred during checkout.", traceId: handler.traceId },
            { status: 500, headers: handler.rateLimitHeaders(rateLimit.remaining, rateLimit.resetAt) }
        );
    }
}
