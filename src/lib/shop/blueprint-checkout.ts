import "server-only";
import { BOOK_BUNDLE_PRICE, CONSTRUCTION_BLUEPRINT_SLUG, SCORP_PLAYBOOK_SLUG } from "./commerce";
import { validPrintOwner } from "./bundle-order";
import { bundleAssetsReady } from "./bundle-assets";
import { shopCheckoutConfigured } from "./verified-offers";

export function bundleCheckoutConfiguration(slug: string) {
    const prefix = slug === CONSTRUCTION_BLUEPRINT_SLUG ? "BLUEPRINT"
        : slug === SCORP_PLAYBOOK_SLUG ? "SCORP" : undefined;
    if (!prefix || process.env[prefix + "_CHECKOUT_ENABLED"] !== "true"
        || process.env[prefix + "_CHECKOUT_SHIPPING"] !== "flat-5-us-ca") return;
    const priceId = process.env[prefix + "_CHECKOUT_PRICE_ID"];
    const productId = process.env[prefix + "_CHECKOUT_PRODUCT_ID"];
    const owner = process.env.SHOP_PRINT_OWNER;
    const other = prefix === "BLUEPRINT" ? "SCORP" : "BLUEPRINT";
    if (!priceId || !/^price_[A-Za-z0-9]+$/.test(priceId)
        || !productId || !/^prod_[A-Za-z0-9]+$/.test(productId)
        || priceId === process.env[other + "_CHECKOUT_PRICE_ID"]
        || productId === process.env[other + "_CHECKOUT_PRODUCT_ID"]
        || !validPrintOwner(owner) || !shopCheckoutConfigured()) return;
    return { slug, priceId, productId, owner };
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

export async function bundleCheckoutOffer(product: BlueprintCatalogProduct | null | undefined, locale: string,
    config = bundleCheckoutConfiguration(product?.slug ?? "")): Promise<{ productId: string; editionId: string; editionLanguage: "en" | "es" } | undefined> {
    if (!config || !product || product.slug !== config.slug) return;
    const matches = product.editions?.filter(item => item._key && item.price === BOOK_BUNDLE_PRICE
        && item.format === "bundle" && (item.language === "en" || item.language === "es")
        && item.stripePriceId === config.priceId && item.stripeProductId === config.productId);
    const choices = matches?.filter(item => item.language === locale);
    const edition = choices?.length === 1 ? choices[0] : matches?.length === 1 ? matches[0] : undefined;
    if (!edition?._key || (edition.language !== "en" && edition.language !== "es")
        || product.editions?.filter(row => row._key === edition._key).length !== 1) return;
    if (!await bundleAssetsReady(config.slug, edition._key, edition.language)) return;
    return { productId: product._id, editionId: edition._key, editionLanguage: edition.language };
}
