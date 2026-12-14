"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { BOOK_BUNDLE_SHIPPING, BOOK_BUNDLE_PRICE, CONSTRUCTION_BLUEPRINT_SLUG, formatProductPrice } from "@/lib/shop/commerce";
import { submitCheckout } from "@/lib/shop/checkout-client";
import { Button } from "@/components/ui/Button";
import { Alert, AlertDescription } from "@/components/ui/Alert";

export function ConstructionBookSalesSection({ checkout, slug = CONSTRUCTION_BLUEPRINT_SLUG }: { slug?: string; checkout?: { productId: string; editionId: string; editionLanguage?: "en" | "es" } }) {
    const t = useTranslations("ConstructionBlueprint");
    const bundle = useTranslations("Shop.Bundle");
    const locale = useLocale();
    const [pending, setPending] = useState(false);
    const [failed, setFailed] = useState(false);

    async function buy() {
        if (!checkout || pending) return;
        setPending(true);
        setFailed(false);
        try {
            const result = await submitCheckout([{
                productId: checkout.productId, editionId: checkout.editionId, slug,
                quantity: 1, expectedUnitAmount: BOOK_BUNDLE_PRICE * 100,
            }], locale);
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
            <h2 className="text-2xl font-bold text-brand-900">{t(slug === CONSTRUCTION_BLUEPRINT_SLUG ? "offerLine" : "scorpOfferLine", { price: BOOK_BUNDLE_PRICE })}</h2>
            <p className="mt-2 text-sm font-semibold text-slate-700">{bundle("shipping", { shipping: formatProductPrice(BOOK_BUNDLE_SHIPPING) })}</p>
            <p className="mt-1 font-semibold text-brand-900">{t("offerTotal", { total: BOOK_BUNDLE_PRICE + BOOK_BUNDLE_SHIPPING })}</p>
            <p className="mt-3 text-slate-700">{t(checkout ? "offerShippingDestination" : "offerUnavailable")}</p>
            {checkout?.editionLanguage && <p className="mt-2 text-sm text-slate-700">{new Intl.DisplayNames(locale, { type: "language" }).of(checkout.editionLanguage)}</p>}
            {checkout && <Button unstyled type="button" disabled={pending} onClick={buy} className="mt-4 block min-h-12 rounded-lg bg-brand-900 px-5 py-2 font-semibold text-white hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-700 disabled:opacity-60">
                {pending ? t("offerCheckoutStarting") : t("offerBuy", { price: BOOK_BUNDLE_PRICE + BOOK_BUNDLE_SHIPPING })}
            </Button>}
            {failed && <Alert variant="warning" className="mt-3"><AlertDescription>{t("offerCheckoutError")}</AlertDescription></Alert>}
            <Link href="/contact" className="mt-4 inline-flex min-h-11 items-center rounded-sm font-semibold text-brand-900 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-700">
                {t("offerInquiry")}
            </Link>
        </div>
    );
}
