"use client";

import { useLocale, useTranslations } from "next-intl";
import type { CartLineItem } from "@/lib/shop/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/Alert";

export function CartPriceReview({ items, prices }: { items: CartLineItem[]; prices: ReadonlyMap<string, number> }) {
    const t = useTranslations("Shop.Cart");
    const locale = useLocale();
    const money = new Intl.NumberFormat(locale === "es" ? "es-US" : "en-US", { style: "currency", currency: "USD" });
    let subtotal = 0;
    const changes = items.map(item => {
        const before = Math.round(item.price * 100);
        const after = prices.get(item.id) ?? before;
        subtotal += after * item.quantity;
        return before === after ? null : (
            <li key={item.id}>{t("quoteLine", { title: item.title, before: money.format(before / 100), after: money.format(after / 100) })}</li>
        );
    });
    return (
        <Alert variant="warning" role="status" className="my-4">
            <AlertTitle>{t("quoteReview")}</AlertTitle>
            <AlertDescription>
                <ul className="my-2 list-disc space-y-1 pl-4">{changes}</ul>
                <p>{t("quotedSubtotal", { amount: money.format(subtotal / 100) })}</p>
            </AlertDescription>
        </Alert>
    );
}
