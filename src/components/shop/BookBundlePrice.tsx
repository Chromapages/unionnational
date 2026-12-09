import { useTranslations } from "next-intl";
import { BOOK_BUNDLE_SHIPPING, formatProductPrice } from "@/lib/shop/commerce";

export function BookBundlePrice({ price, className }: { price: number; className?: string }) {
    const t = useTranslations("Shop.Bundle");

    return <p className={className} data-book-bundle-price>
        {t("price", { price: formatProductPrice(price), shipping: formatProductPrice(BOOK_BUNDLE_SHIPPING) })}
    </p>;
}
