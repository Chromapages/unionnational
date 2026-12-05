"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { beginCheckout, quotePrices } from "@/lib/shop/checkout-client";
import { useCartStore } from "@/store/useCartStore";
import type { CartLineItem } from "@/lib/shop/types";

const checkoutErrorKeys = {
    CHECKOUT_DISABLED: "checkoutUnavailable", CHECKOUT_NOT_CONFIGURED: "checkoutUnavailable", CHECKOUT_UNAVAILABLE: "checkoutUnavailable",
    RATE_LIMITED: "checkoutRateLimited", EMPTY_CART: "empty", INVALID_CART: "checkoutInvalidCart", INVALID_CART_ITEM: "checkoutInvalidCart",
    CART_TOO_LARGE: "checkoutTooLarge", REQUEST_TOO_LARGE: "checkoutTooLarge", OFFER_UNAVAILABLE: "checkoutOfferUnavailable",
    PRODUCT_NOT_FOUND: "checkoutOfferUnavailable", STRIPE_PRICE_MISSING: "checkoutOfferUnavailable", CHECKOUT_ATTEMPT_CONFLICT: "checkoutAttemptConflict",
} as const;

export function useCartCheckout(items: CartLineItem[], drawer = false) {
    const t = useTranslations("Shop.Cart");
    const locale = useLocale();
    const inFlight = useRef(false);
    const mounted = useRef(false);
    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);
    const [isSubmitting, setSubmitting] = useState(false);
    const [review, setReview] = useState<{ cart: CartLineItem[]; prices: ReadonlyMap<string, number> }>();
    const [error, setError] = useState<{ cart: CartLineItem[]; message: string }>();
    const prices = review?.cart === items ? review.prices : undefined;

    async function checkout() {
        if (inFlight.current || !items.length) return;
        inFlight.current = true;
        setSubmitting(true);
        setError(undefined);
        let snapshot = items;
        let drawerClosed = false;
        const unsubscribe = drawer ? useCartStore.subscribe(state => { if (!state.isOpen) drawerClosed = true; }) : undefined;
        const isCurrent = () => mounted.current && !drawerClosed && useCartStore.getState().items === snapshot;
        try {
            if (prices) {
                // This is the explicit confirmation click, not the response that proposed a new price.
                if (!isCurrent()) return;
                useCartStore.getState().applyQuotedPrices(prices);
                snapshot = useCartStore.getState().items;
                setReview(undefined);
            }
            const result = await beginCheckout(snapshot, locale);
            if (!isCurrent()) return;
            if (result.ok && result.redirectUrl) {
                window.location.assign(result.redirectUrl);
                return;
            }
            if (result.code === "CART_REQUOTE") {
                const updated = quotePrices(result.quote, snapshot);
                if (updated && snapshot.some(item => updated.get(item.id) !== Math.round(item.price * 100))) {
                    setReview({ cart: snapshot, prices: updated });
                    return;
                }
            }
            if (result.code === "OFFER_UNAVAILABLE" && result.item) {
                const unavailable = snapshot.find(item => item.productId === result.item?.productId && item.slug === result.item.slug && item.editionId === result.item.editionId);
                if (unavailable) {
                    setError({ cart: snapshot, message: t("checkoutLineUnavailable", { title: unavailable.title }) });
                    return;
                }
            }
            const code = result.code as keyof typeof checkoutErrorKeys;
            setError({ cart: snapshot, message: t(Object.hasOwn(checkoutErrorKeys, code) ? checkoutErrorKeys[code] : "checkoutError") });
        } catch {
            if (isCurrent()) setError({ cart: snapshot, message: t("checkoutError") });
        } finally {
            unsubscribe?.();
            inFlight.current = false;
            if (mounted.current) setSubmitting(false);
        }
    }

    return { checkout, isSubmitting, prices, checkoutMessage: error?.cart === items ? error.message : null };
}
