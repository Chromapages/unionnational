"use client";

import { useEffect } from "react";
import { useMetaConfig } from "@/components/seo/MetaReviewedBoundary";
import { subscribeMetaConsent, getMetaExpansionGrant } from "@/lib/analytics/meta-consent";
import { META_EXPANSION_GRANT_HEADER } from "@/lib/analytics/meta-lead-grant";
import { sendMetaImage } from "@/lib/analytics/meta-browser-events";

export function MetaBookPurchase({ reference, locale }: { reference: string; locale: "en" | "es" }) {
    const { bookPurchase, origin, pixelId } = useMetaConfig() ?? {};
    useEffect(() => {
        if (!bookPurchase || !origin || !pixelId || window.location.origin !== origin) return;
        const currentGrant = getMetaExpansionGrant();
        if (!currentGrant) return;
        const grant = currentGrant;
        const pixel = { id: pixelId, source: `${origin}/${locale}/shop` };
        const controller = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        const delays = [500, 1_500, 3_500];
        const allowed = () => !controller.signal.aborted && grant === getMetaExpansionGrant()
            && window.location.origin === origin && window.location.pathname === `/${locale}/shop/success`;
        async function check(attempt: number) {
            if (!allowed()) return;
            try {
                const response = await fetch("/api/analytics/meta/purchase/claim", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", [META_EXPANSION_GRANT_HEADER]: grant },
                    body: JSON.stringify(reference),
                    signal: controller.signal,
                });
                if (!allowed()) return;
                if (response.status === 202 && attempt < delays.length) {
                    timer = setTimeout(() => void check(attempt + 1), delays[attempt]);
                } else if (response.status === 200) {
                    const receipt = await response.json();
                    if (allowed() && Number.isSafeInteger(receipt.amount) && receipt.amount > 0 && receipt.currency === "USD") {
                        sendMetaImage(pixel.id, pixel.source, { name: "Purchase", amount: receipt.amount, currency: "USD" });
                    }
                }
            } catch { /* Measurement must not affect the receipt page. */ }
        }
        const unsubscribe = subscribeMetaConsent(() => {
            if (getMetaExpansionGrant() !== grant) controller.abort();
        });
        void check(0);
        return () => { controller.abort(); clearTimeout(timer); unsubscribe(); };
    }, [bookPurchase, origin, pixelId, reference, locale]);
    return null;
}
