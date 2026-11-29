"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CONSTRUCTION_BLUEPRINT_PRICE, CONSTRUCTION_BLUEPRINT_SLUG } from "@/lib/shop/commerce";
import { submitCheckout } from "@/lib/shop/checkout-client";

export function ConstructionBookSalesSection({ checkout }: { checkout?: { productId: string; editionId: string; editionLanguage?: "en" | "es" } }) {
    const t = useTranslations("ConstructionBlueprint");
    const locale = useLocale();
    const [pending, setPending] = useState(false);
    const [failed, setFailed] = useState(false);

    async function buy() {
        if (!checkout || pending) return;
        setPending(true);
        setFailed(false);
        try {
            const result = await submitCheckout([{
                productId: checkout.productId, editionId: checkout.editionId, slug: CONSTRUCTION_BLUEPRINT_SLUG,
                quantity: 1, expectedUnitAmount: CONSTRUCTION_BLUEPRINT_PRICE * 100,
            }]);
            if (result.ok && result.code === "STRIPE_CHECKOUT_SESSION_CREATED" && result.redirectUrl) {
                window.location.assign(result.redirectUrl);
                return;
            }
        } catch {
            // Keep the localized inquiry available if checkout cannot be reached.
        }
        setFailed(true);
        setPending(false);
    }

    return (
        <div>
            <h2 className="text-2xl font-bold text-brand-900">{t("offerLine", { price: CONSTRUCTION_BLUEPRINT_PRICE })}</h2>
            <p className="mt-3 text-slate-700">{t(checkout ? "offerShippingIncluded" : "offerUnavailable")}</p>
            {checkout?.editionLanguage && <p className="mt-2 text-sm text-slate-700">{new Intl.DisplayNames(locale, { type: "language" }).of(checkout.editionLanguage)}</p>}
            {checkout && <button type="button" disabled={pending} onClick={buy} className="mt-4 block min-h-12 rounded-lg bg-brand-900 px-5 py-2 font-semibold text-white hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-700 disabled:opacity-60">
                {pending ? t("offerCheckoutStarting") : t("offerBuy", { price: CONSTRUCTION_BLUEPRINT_PRICE })}
            </button>}
            {failed && <p role="alert" className="mt-3 text-slate-700">{t("offerCheckoutError")}</p>}
            <Link href="/contact" className="mt-4 inline-flex min-h-11 items-center rounded-sm font-semibold text-brand-900 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-700">
                {t("offerInquiry")}
            </Link>
        </div>
    );
}
