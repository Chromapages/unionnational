import "server-only";

import {
    isMetaPageKey,
    isNeutralMetaCampaignCode,
    requiresMetaContentReview,
    type MetaPagePolicy,
} from "./meta-page-policy";

export type MetaClientConfig = MetaPagePolicy & { pixelId: string };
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

function readMetaConfig(env: MetaEnvironment): {
    client: MetaClientConfig;
    contentDigests: Record<string, unknown>;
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
        const digest = contentDigests[path];
        if (typeof digest !== "string" || digest.length !== 64 || /[^a-f0-9]/.test(digest)) return null;
        requiredReviews++;
    }
    if (Object.keys(contentDigests).length !== requiredReviews) return null;

    return { client: { pixelId, origin, approvedPageKeys, campaigns, referrerOrigins }, contentDigests };
}

export function getMetaClientConfig(env: MetaEnvironment = process.env): MetaClientConfig | null {
    return readMetaConfig(env)?.client ?? null;
}

export function isMetaPageApproved(path: string, digest?: string, env: MetaEnvironment = process.env): boolean {
    if (!isMetaPageKey(path)) return false;
    const config = readMetaConfig(env);
    return config !== null && config.client.approvedPageKeys.includes(path) &&
        (!requiresMetaContentReview(path) || config.contentDigests[path] === digest);
}
