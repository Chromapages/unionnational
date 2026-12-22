import { useLocale, useTranslations } from "next-intl";
import { BOOK_BUNDLE_SHIPPING } from "@/lib/shop/commerce";
import { storefrontOffer } from "@/lib/shop/storefront";

export function BookCheckoutLink({ slug, title }: { slug: string; title: string }) {
    const t = useTranslations("ConstructionBlueprint");
    const locale = useLocale();
    const offer = storefrontOffer(slug);
    if (!offer?.checkout) return null;
    return <a href={offer.checkout} referrerPolicy="no-referrer"
        className="mt-3 inline-flex min-h-12 items-center rounded-lg bg-gold-300 px-4 py-3 text-sm font-bold leading-snug text-brand-950 hover:bg-gold-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
        <span>
            {t("offerBuy", { price: offer.price + BOOK_BUNDLE_SHIPPING })}
            {locale === "es" && !offer.audio && <span className="block">Pago en inglés</span>}
        </span>
        <span className="sr-only"> ({title})</span>
    </a>;
}
