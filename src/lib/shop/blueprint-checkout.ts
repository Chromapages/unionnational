import "server-only";
import { CONSTRUCTION_BLUEPRINT_PRICE, CONSTRUCTION_BLUEPRINT_SLUG } from "./commerce";
import { shopCheckoutConfigured } from "./verified-offers";

export function blueprintCheckoutConfiguration() {
    const priceId = process.env.BLUEPRINT_CHECKOUT_PRICE_ID;
    const productId = process.env.BLUEPRINT_CHECKOUT_PRODUCT_ID;
    if (process.env.BLUEPRINT_CHECKOUT_SHIPPING !== "included-us-ca" || !priceId || !/^price_[A-Za-z0-9]+$/.test(priceId)
        || !productId || !/^prod_[A-Za-z0-9]+$/.test(productId)
        || !shopCheckoutConfigured()) return undefined;
    return { priceId, productId };
}

type BlueprintCatalogProduct = {
    _id: string;
    slug?: string | null;
    editions?: readonly {
        _key?: string | null;
        price?: number | null;
        format?: string | null;
        language?: string | null;
        stripePriceId?: string | null;
        stripeProductId?: string | null;
    }[] | null;
};

export interface BlueprintCheckoutOffer {
    productId: string;
    editionId: string;
    editionLanguage?: "en" | "es";
}

export function blueprintCheckoutOffer(product: BlueprintCatalogProduct | null | undefined, locale: string, config = blueprintCheckoutConfiguration()): BlueprintCheckoutOffer | undefined {
    if (!config || product?.slug !== CONSTRUCTION_BLUEPRINT_SLUG) return undefined;
    const matches = product.editions?.filter(item => item._key && item.price === CONSTRUCTION_BLUEPRINT_PRICE
        && item.format === "bundle"
        && (item.language == null || item.language === "en" || item.language === "es")
        && item.stripePriceId === config.priceId && item.stripeProductId === config.productId);
    const choices = matches?.filter(item => item.language === locale);
    const edition = choices?.length === 1 ? choices[0] : choices?.length ? undefined : matches?.length === 1 ? matches[0] : undefined;
    return edition?._key ? { productId: product._id, editionId: edition._key, editionLanguage: edition.language === "en" || edition.language === "es" ? edition.language : undefined } : undefined;
}
