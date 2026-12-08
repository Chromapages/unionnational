const pageViewOnlyKeys = ["/en", "/es", "/en/contact", "/es/contact", "/en/book", "/es/book"] as const;
const pageViewOnlyPaths = new Set<string>(pageViewOnlyKeys);

const metaPageKeys = [
    ...pageViewOnlyKeys,
    "/en/about", "/es/about",
    "/en/blog", "/es/blog",
    "/en/blog/construction-job-profit-calculation", "/es/blog/construction-job-profit-calculation",
    "/en/blog/profit-versus-cash-flow", "/es/blog/profit-versus-cash-flow",
    "/en/blog/restaurant-card-sales-bank-deposits", "/es/blog/restaurant-card-sales-bank-deposits",
    "/en/fractional-cfo", "/es/fractional-cfo",
    "/en/new-business-formation", "/es/new-business-formation",
    "/en/payroll-services", "/es/payroll-services",
    "/en/pricing", "/es/pricing",
    "/en/strategic-bookkeeping", "/es/strategic-bookkeeping",
    "/en/tax-planning", "/es/tax-planning",
    "/en/tax-preparation-and-filing", "/es/tax-preparation-and-filing",
    "/en/hub",
    "/en/hub/industries",
    "/en/industries/e-commerce",
    "/en/industries/real-estate",
] as const;

export type MetaPageKey = (typeof metaPageKeys)[number];
const candidates = new Set<string>(metaPageKeys);

type MetaCampaign = { source: string; medium: string; campaign: string };
export type MetaPagePolicy = {
    origin: string;
    approvedPageKeys: MetaPageKey[];
    campaigns: MetaCampaign[];
    referrerOrigins: string[];
};

export function isMetaPageKey(path: string): path is MetaPageKey {
    return candidates.has(path);
}

export function isMetaPageViewOnly(path: string) {
    return pageViewOnlyPaths.has(path);
}

export function isMetaContactPath(path: string): path is "/en/contact" | "/es/contact" {
    return path === "/en/contact" || path === "/es/contact";
}

export function requiresMetaContentReview(path: MetaPageKey): boolean {
    return !isMetaPageViewOnly(path) && path !== "/en/industries/e-commerce" && path !== "/en/industries/real-estate";
}

export function isNeutralMetaCampaignCode(value: unknown): value is string {
    return typeof value === "string" && value.length <= 40 && /^[a-z]/.test(value) && !/[^a-z0-9_-]/.test(value) &&
        !/(?:^|[_-])(?:tax|irs|debt|ssn|ein|token|session|receipt)(?:$|[_-])|[0-9]{7}/.test(value);
}

function isMetaCampaignAllowed(search: string, campaigns: MetaCampaign[]): boolean {
    const fields = search.slice(1).split("&");
    if (fields.length !== 3) return false;

    let source = "", medium = "", campaign = "";
    for (const field of fields) {
        const separator = field.indexOf("=");
        if (separator === -1) return false;
        const key = field.slice(0, separator);
        const value = field.slice(separator + 1);
        if (!isNeutralMetaCampaignCode(value)) return false;
        if (key === "utm_source") source = value;
        else if (key === "utm_medium") medium = value;
        else if (key === "utm_campaign") campaign = value;
        else return false;
    }
    // With exactly three fields, requiring all three names also rejects duplicates.
    if (!source || !medium || !campaign) return false;
    return campaigns.some(tuple => source === tuple.source && medium === tuple.medium && campaign === tuple.campaign);
}

function parseUrl(value: string): URL | null {
    try {
        return new URL(value);
    } catch {
        return null;
    }
}

function resolveMetaUrl(url: URL, href: string, policy: MetaPagePolicy): MetaPageKey | null {
    const { origin, pathname, search } = url;
    // Compare against only the serialized components we permit, including the raw query spelling.
    // These pages must neither run the SDK nor be passed to it as referrers.
    if (origin !== policy.origin || href !== `${origin}${pathname}${search}` || isMetaPageViewOnly(pathname) ||
        !isMetaPageKey(pathname) || !policy.approvedPageKeys.includes(pathname)) return null;
    return !search || isMetaCampaignAllowed(search, policy.campaigns) ? pathname : null;
}

export function resolveMetaLocation(href: string, policy: MetaPagePolicy): MetaPageKey | null {
    const url = parseUrl(href);
    return url ? resolveMetaUrl(url, href, policy) : null;
}

export function isMetaReferrerAllowed(referrer: string, policy: MetaPagePolicy): boolean {
    if (referrer === "") return true;
    const url = parseUrl(referrer);
    if (!url) return false;
    if (url.origin === policy.origin) return resolveMetaUrl(url, referrer, policy) !== null;
    return url.protocol === "https:" && policy.referrerOrigins.includes(url.origin) &&
        (referrer === url.origin || referrer === `${url.origin}/`);
}
