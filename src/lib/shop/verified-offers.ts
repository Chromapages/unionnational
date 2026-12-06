import "server-only";
import { getEnv, publicEnv } from "@/lib/config/env";
import { extractString } from "@/lib/utils";
import { canonicalBookFormat, CONSTRUCTION_BLUEPRINT_SLUG, storefrontBookCopyKeys } from "./commerce";
import { fulfillmentConfigurationGaps, paymentStorageGaps } from "./payment-configuration";
import { receiptSigningSecrets } from "./payment-security";
import { paymentsEnabled } from "./payments-enabled.mjs";

export function shopCheckoutConfigured() {
    return paymentsEnabled() && !!getEnv("STRIPE_SECRET_KEY") && !!getEnv("STRIPE_WEBHOOK_SECRET") && receiptSigningSecrets().length > 0
        && (process.env.NODE_ENV !== "production" || (!!getEnv("UPSTASH_REDIS_REST_URL") && !!getEnv("UPSTASH_REDIS_REST_TOKEN")))
        && !paymentStorageGaps({ ...process.env, NEXT_PUBLIC_SANITY_DATASET: publicEnv.sanityDataset }).length
        && !fulfillmentConfigurationGaps(getEnv("GHL_SHOP_PURCHASE_WEBHOOK_URL")).length;
}

type Approval = {
    slug: string;
    editionId: string;
    stripePriceId: string;
    stripeProductId: string;
    unitAmount: number;
    format: "digital" | "physical" | "audio" | "bundle";
    language: "en" | "es" | null;
    shipping?: "included-us-ca";
};

type CatalogProduct = {
    slug?: string | null;
    editions?: readonly {
        _key?: string | null;
        name?: unknown;
        description?: unknown;
        price?: number | null;
        format?: string | null;
        language?: string | null;
        stripePriceId?: string | null;
        stripeProductId?: string | null;
    }[] | null;
};

export interface VerifiedBookEdition {
    id: string;
    _key: string;
    language: "en" | "es" | null;
    name: string;
    description: string;
    price: number;
    unitAmount: number;
    format: Approval["format"];
    stripePriceId: string;
    stripeProductId: string;
}

export function approvedShopOffers() {
    const offers = new Map<string, Approval>();
    const raw = process.env.SHOP_VERIFIED_OFFERS;
    if (!raw || !shopCheckoutConfigured()) return offers;
    try {
        const records: unknown = JSON.parse(raw);
        if (!Array.isArray(records)) return offers;
        for (const row of records) {
            if (!row || typeof row !== "object" || !Object.hasOwn(storefrontBookCopyKeys, row.slug)
                || [CONSTRUCTION_BLUEPRINT_SLUG, "the-retirement-crisis-in-america"].includes(row.slug)
                || typeof row.editionId !== "string" || !row.editionId.trim()
                || !/^price_[A-Za-z0-9]+$/.test(row.stripePriceId) || !/^prod_[A-Za-z0-9]+$/.test(row.stripeProductId)
                || !Number.isSafeInteger(row.unitAmount) || row.unitAmount <= 0
                || !["digital", "physical", "audio", "bundle"].includes(row.format)
                || !["en", "es", null].includes(row.language)) return new Map<string, Approval>();
            if (row.format === "physical" || row.format === "bundle") {
                if (row.shipping !== "included-us-ca") return new Map<string, Approval>();
            } else if (row.shipping !== undefined) return new Map<string, Approval>();
            const key = `${row.slug}:${row.editionId}`;
            if (offers.has(key)) return new Map<string, Approval>();
            offers.set(key, row as Approval);
        }
    } catch { return new Map<string, Approval>(); }
    return offers;
}

export function verifiedBookEditions(product: CatalogProduct, locale: string, approvals = approvedShopOffers()): VerifiedBookEdition[] {
    const { slug, editions } = product;
    if (!slug || !editions?.length) return [];
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    for (const edition of editions) {
        if (!edition._key) continue;
        if (seen.has(edition._key)) duplicates.add(edition._key);
        seen.add(edition._key);
    }
    return editions.flatMap(edition => {
        const id = edition._key;
        const offer = id && !duplicates.has(id) ? approvals.get(`${slug}:${id}`) : undefined;
        const language = edition.language ?? null;
        if (!offer || offer.language !== language
            || canonicalBookFormat(edition.format) !== offer.format || edition.price !== offer.unitAmount / 100
            || edition.stripePriceId !== offer.stripePriceId || edition.stripeProductId !== offer.stripeProductId) return [];
        return [{ id: offer.editionId, _key: offer.editionId, language: offer.language, name: extractString(edition.name, locale, offer.format),
            description: extractString(edition.description, locale), price: offer.unitAmount / 100, unitAmount: offer.unitAmount,
            format: offer.format, stripePriceId: offer.stripePriceId, stripeProductId: offer.stripeProductId }];
    });
}
