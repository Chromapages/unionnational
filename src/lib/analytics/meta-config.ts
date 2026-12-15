import "server-only";
import { isSelectableLeadPage } from "./meta-lead-pages";

import {
    isMetaPageKey,
    isMetaContactPath,
    isMetaExpansionPageView,
    isMetaShopPath,
    isNeutralMetaCampaignCode,
    requiresMetaContentReview,
    type MetaPagePolicy,
} from "./meta-page-policy";

export type MetaClientConfig = MetaPagePolicy & {
    pixelId: string;
    contactLeadEnabled?: true;
    independentLeads?: "contact" | "selected" | "all";
    independentPaths?: string[];
    publicFormLeads?: true;
    bookViews?: true;
    bookCart?: true;
    bookPurchase?: true;
    contactClicks?: true;
};
type MetaEnvironment = Record<string, string | undefined>;

function parseJson(value: string): unknown {
    try {
        return JSON.parse(value);
    } catch {
        return undefined;
    }
}

function isCanonicalOrigin(value: unknown, allowLoopback = false): value is string {
    if (typeof value !== "string") return false;
    try {
        const url = new URL(value);
        const loopbackFixture = allowLoopback && url.protocol === "http:" &&
            ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
        return value === url.origin && (url.protocol === "https:" || loopbackFixture);
    } catch {
        return false;
    }
}

function isMetaCampaign(value: unknown): value is MetaPagePolicy["campaigns"][number] {
    return typeof value === "object" && value !== null && Object.keys(value).length === 3 &&
        "source" in value && isNeutralMetaCampaignCode(value.source) &&
        "medium" in value && isNeutralMetaCampaignCode(value.medium) &&
        "campaign" in value && isNeutralMetaCampaignCode(value.campaign);
}

function isDigest(value: unknown): value is string {
    return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function readMetaConfig(env: MetaEnvironment): {
    client: MetaClientConfig;
    contentDigests: Record<string, unknown>;
    expansionDigests: Record<string, unknown>;
} | null {
    if (env.META_TRACKING_ENABLED !== "true" || env.META_PRIVACY_APPROVED !== "true" ||
        env.META_PROVIDER_SETTINGS_CONFIRMED !== "true") return null;

    const pixelId = env.META_PIXEL_ID;
    const origin = env.META_APPROVED_ORIGIN;
    const approvedPageKeys = env.META_APPROVED_PAGE_KEYS?.split(",").map(key => key.trim());
    if (!pixelId || /\D/.test(pixelId) || !approvedPageKeys || !approvedPageKeys.every(isMetaPageKey) ||
        new Set(approvedPageKeys).size !== approvedPageKeys.length) return null;
    if (!isCanonicalOrigin(origin, env.NODE_ENV === "development" || env.NODE_ENV === "test")) return null;

    const campaigns = parseJson(env.META_APPROVED_CAMPAIGNS ?? "[]");
    if (!Array.isArray(campaigns) || !campaigns.every(isMetaCampaign)) return null;
    const referrerOrigins = parseJson(env.META_APPROVED_REFERRER_ORIGINS ?? "[]");
    if (!Array.isArray(referrerOrigins) || !referrerOrigins.every(value => isCanonicalOrigin(value))) return null;

    const digests = parseJson(env.META_APPROVED_CONTENT_DIGESTS ?? "{}");
    if (typeof digests !== "object" || digests === null || Array.isArray(digests)) return null;
    const contentDigests = digests as Record<string, unknown>;
    let requiredReviews = 0;
    for (const path of approvedPageKeys) {
        if (!requiresMetaContentReview(path)) continue;
        if (!isDigest(contentDigests[path])) return null;
        requiredReviews++;
    }
    if (Object.keys(contentDigests).length !== requiredReviews) return null;

    const client: MetaClientConfig = { pixelId, origin, approvedPageKeys, campaigns, referrerOrigins };
    const expansionKeys = env.META_EXPANSION_APPROVED_PAGE_KEYS?.split(",").map(key => key.trim()) ?? [];
    const expansion = parseJson(env.META_EXPANSION_APPROVED_CONTENT_DIGESTS ?? "{}") as Record<string, unknown> | null;
    let expansionDigests: Record<string, unknown> = {};
    if (expansion && typeof expansion === "object" && !Array.isArray(expansion) &&
        Object.keys(expansion).length === expansionKeys.length && new Set(expansionKeys).size === expansionKeys.length &&
        expansionKeys.every(key => isMetaPageKey(key) && (isMetaExpansionPageView(key) || isMetaShopPath(key)) && isDigest(expansion[key]))) {
        const reviewed = expansionKeys.filter(isMetaPageKey);
        if (reviewed.length) {
            expansionDigests = expansion;
            client.expansionPageKeys = reviewed;
            client.approvedPageKeys = [...new Set([...approvedPageKeys, ...reviewed])];
        }
    }
    if (env.META_PUBLIC_PAGE_VIEWS_ENABLED === "true" && client.expansionPageKeys?.some(isMetaExpansionPageView)) client.publicPageViews = true;
    if (env.META_BOOK_VIEWS_ENABLED === "true" && client.expansionPageKeys?.some(isMetaShopPath)) client.bookViews = true;
    if (env.META_BOOK_CART_ENABLED === "true" && client.expansionPageKeys?.some(isMetaShopPath)) client.bookCart = true;
    if (env.META_BOOK_PURCHASE_ENABLED === "true") client.bookPurchase = true;
    return { client, contentDigests, expansionDigests };
}

export function getMetaClientConfig(env: MetaEnvironment = process.env): MetaClientConfig | null {
    const client = readMetaConfig(env)?.client;
    if (!client) return null;
    if (contactLeadSettings(client, env)) {
        client.contactLeadEnabled = true;
        if (env.META_INDEPENDENT_LEADS === "contact" || env.META_INDEPENDENT_LEADS === "all") {
            client.independentLeads = env.META_INDEPENDENT_LEADS;
        }
        if (env.META_PUBLIC_FORM_LEADS_ENABLED === "true") client.publicFormLeads = true;
        if (env.META_INDEPENDENT_LEADS === "selected") {
            // Keep the Contact pilot on malformed input. Never partially accept a list.
            client.independentLeads = "contact";
            const paths = env.META_INDEPENDENT_PATHS?.split(",").map(path => path.trim());
            if (client.publicFormLeads && paths?.length && new Set(paths).size === paths.length &&
                paths.every(isSelectableLeadPage)) {
                client.independentLeads = "selected";
                client.independentPaths = paths;
            }
        }
        if (env.META_CONTACT_CLICKS_ENABLED === "true") client.contactClicks = true;
    }
    return client;
}

function contactLeadSettings(meta: MetaClientConfig, env: MetaEnvironment) {
    // Fail closed for inquiry tracking if the production dataset changes.
    if ((env.NODE_ENV === "production" || meta.origin === "https://unionnationaltax.com") &&
        meta.pixelId !== "1320632069943065") return null;
    const signingKey = env.META_CONTACT_SDK_SIGNING_KEY;
    const redisUrl = env.UPSTASH_REDIS_REST_URL;
    const redisToken = env.UPSTASH_REDIS_REST_TOKEN;
    if (env.META_CONTACT_SDK_ENABLED !== "true" ||
        meta.approvedPageKeys.filter(isMetaContactPath).length !== 2 ||
        !signingKey || !/^[a-f0-9]{64}$/i.test(signingKey) || !redisUrl || !redisToken) return null;
    // Release approval covers the SDK and all four inquiry choices in both languages.
    if (env.NODE_ENV === "production" && env.META_CONTACT_SDK_RELEASE_APPROVED !== "true") return null;
    return { meta, signingKey, redisUrl, redisToken };
}

export function getMetaContactLeadConfig() {
    const meta = readMetaConfig(process.env)?.client;
    return meta ? contactLeadSettings(meta, process.env) : null;
}

export function isMetaPageApproved(path: string, digest?: string, env: MetaEnvironment = process.env): boolean {
    if (!isMetaPageKey(path)) return false;
    const config = readMetaConfig(env);
    if (!config?.client.approvedPageKeys.includes(path)) return false;
    if (config.client.expansionPageKeys?.includes(path)) return config.expansionDigests[path] === digest;
    return !requiresMetaContentReview(path) || config.contentDigests[path] === digest;
}
