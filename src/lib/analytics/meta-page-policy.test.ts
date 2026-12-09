import { describe, expect, it } from "vitest";
import { isMetaPageKey, isMetaReferrerAllowed, requiresMetaContentReview, resolveMetaLocation, type MetaPagePolicy } from "./meta-page-policy";

const reviewedPaths = [
    "/en/about", "/es/about",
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
    "/en/hub", "/en/hub/industries", "/en/industries/e-commerce", "/en/industries/real-estate",
] as const;
const origin = "https://public.example.test";
const referrerOrigin = "https://referrer.example.test";
const policy: MetaPagePolicy = {
    origin,
    approvedPageKeys: [...reviewedPaths],
    campaigns: [
        { source: "meta", medium: "paid_social", campaign: "public-site" },
        { source: "newsletter", medium: "email", campaign: "autumn" },
    ],
    referrerOrigins: [referrerOrigin],
};
const pageUrl = `${origin}/en/about`;
const tag = "utm_source=meta&utm_medium=paid_social&utm_campaign=public-site";

describe("Meta page coverage", () => {
    it.each(reviewedPaths)("accepts the exact configured URL %s", path => {
        expect(isMetaPageKey(path)).toBe(true);
        expect(resolveMetaLocation(`${origin}${path}`, policy)).toBe(path);
        expect(requiresMetaContentReview(path)).toBe(path !== "/en/industries/e-commerce" && path !== "/en/industries/real-estate");
    });

    it.each([
        "/", "/about",
        "/en/team", "/es/team", "/en/faq", "/es/faq", "/es/hub", "/es/hub/industries",
        "/es/industries/e-commerce", "/es/industries/real-estate",
        "/en/blog/2026-year-end-business-tax-checklist", "/es/blog/2026-year-end-business-tax-checklist",
        "/en/blog/another-article", "/en/contact/thanks", "/es/book/confirmation", "/en/restaurants/booking", "/en/shop/success", "/en/legal/privacy-policy",
        "/en/about/", "/en//about", "/en/ABOUT", "/en/%61bout", "/en%2Fabout", "/en/%ZZabout", "/en/./about",
    ])("rejects excluded or inexact path %s", path => {
        expect(isMetaPageKey(path)).toBe(false);
        expect(resolveMetaLocation(`${origin}${path}`, policy)).toBeNull();
    });

    it.each(["/en/services", "/es/services", "/en/industries", "/es/industries", "/en/blog", "/es/blog"] as const)(
        "requires content review for %s and excludes it from the SDK",
        path => {
            const configured = { ...policy, approvedPageKeys: [...policy.approvedPageKeys, path] };
            expect(isMetaPageKey(path)).toBe(true);
            expect(requiresMetaContentReview(path)).toBe(true);
            expect(resolveMetaLocation(`${origin}${path}`, configured)).toBeNull();
        },
    );
    it.each(["/en", "/es", "/en/contact", "/es/contact", "/en/book", "/es/book"] as const)(
        "accepts %s for a page view but keeps it out of the SDK and its referrers",
        path => {
            const configured = { ...policy, approvedPageKeys: [...policy.approvedPageKeys, path] };
            expect(isMetaPageKey(path)).toBe(true);
            expect(requiresMetaContentReview(path)).toBe(false);
            expect(resolveMetaLocation(`${origin}${path}`, configured)).toBeNull();
            expect(isMetaReferrerAllowed(`${origin}${path}`, configured)).toBe(false);
        },
    );

    it("requires explicit approval for the exact localized path", () => {
        const onlyEnglish: MetaPagePolicy = { ...policy, approvedPageKeys: ["/en/about"] };
        expect(resolveMetaLocation(pageUrl, onlyEnglish)).toBe("/en/about");
        expect(resolveMetaLocation(`${origin}/es/about`, onlyEnglish)).toBeNull();
        expect(resolveMetaLocation("http://127.0.0.1:3012/en/about", { ...onlyEnglish, origin: "http://127.0.0.1:3012" })).toBe("/en/about");
    });

    it.each([
        "/en/about", "not a URL", ` ${pageUrl}`, `${pageUrl}\n`,
        "https://PUBLIC.example.test/en/about", "https://public.example.test:443/en/about", "http://public.example.test/en/about",
        "https://other.example.test/en/about", "https://public.example.test./en/about",
        "https://@public.example.test/en/about", "https://fixture:secret@public.example.test/en/about",
        `${origin}\\en\\about`, `${origin}/skip/../en/about`, `${origin}/en/%2e/about`,
        `${pageUrl}?`, `${pageUrl}#`, `${pageUrl}#intro`, `${pageUrl}?${tag}#`,
    ])("rejects a noncanonical or unsafe full URL %j", href => {
        expect(resolveMetaLocation(href, policy)).toBeNull();
    });
});

describe("Meta campaign queries", () => {
    it.each([tag, "utm_campaign=public-site&utm_source=meta&utm_medium=paid_social", "utm_source=newsletter&utm_medium=email&utm_campaign=autumn"])(
        "accepts a complete reviewed tuple in any field order: %s", query => {
            expect(resolveMetaLocation(`${pageUrl}?${query}`, policy)).toBe("/en/about");
        },
    );

    it("does not approve the cross-product of separately reviewed tuples", () => {
        for (const { source } of policy.campaigns) {
            for (const { medium } of policy.campaigns) {
                for (const { campaign } of policy.campaigns) {
                    const query = `utm_source=${source}&utm_medium=${medium}&utm_campaign=${campaign}`;
                    if (policy.campaigns.some(tuple => tuple.source === source && tuple.medium === medium && tuple.campaign === campaign)) continue;
                    expect(resolveMetaLocation(`${pageUrl}?${query}`, policy)).toBeNull();
                }
            }
        }
    });

    it.each([
        "utm_source=meta&utm_medium=paid_social",
        "utm_source=meta&utm_medium=paid_social&utm_campaign=",
        "utm_source=Meta&utm_medium=paid_social&utm_campaign=public-site",
        "UTM_SOURCE=meta&utm_medium=paid_social&utm_campaign=public-site",
        "%75tm_source=meta&utm_medium=paid_social&utm_campaign=public-site",
        "utm_source=m%65ta&utm_medium=paid_social&utm_campaign=public-site",
        "utm_source=meta&utm_medium=paid+social&utm_campaign=public-site",
        "utm_source=meta&utm_source=meta&utm_campaign=public-site",
        `${tag}&utm_source=meta`, `${tag}&fbclid=fixture`, `${tag}&gclid=fixture`, `${tag}&utm_content=fixture`, `${tag}&`,
        `&${tag}`, tag.replace("meta", "person%40example.test"),
    ])("rejects malformed, encoded, or unapproved query %s", query => {
        expect(resolveMetaLocation(`${pageUrl}?${query}`, policy)).toBeNull();
    });

    it("does not accept an unsafe tuple even if supplied in policy", () => {
        const unsafe = { ...policy, campaigns: [{ source: "meta", medium: "paid_social", campaign: "irs-debt" }] };
        expect(resolveMetaLocation(`${pageUrl}?utm_source=meta&utm_medium=paid_social&utm_campaign=irs-debt`, unsafe)).toBeNull();
    });
});

describe("Meta referrer policy", () => {
    it.each(["", referrerOrigin, `${referrerOrigin}/`, pageUrl, `${pageUrl}?${tag}`])(
        "accepts empty, reviewed origin-only, or eligible same-origin referrer %j", referrer => {
            expect(isMetaReferrerAllowed(referrer, policy)).toBe(true);
        },
    );

    it.each([
        "not a URL", "/en/about", "https://unapproved.example.test/", "http://referrer.example.test/",
        "https://REFERRER.example.test/", "https://referrer.example.test:443/", "https://@referrer.example.test/",
        "https://fixture:secret@referrer.example.test/", `${referrerOrigin}/out`, `${referrerOrigin}/out/..`,
        `${referrerOrigin}/?`, `${referrerOrigin}/#`, `${referrerOrigin}/?${tag}`, `${referrerOrigin}/#about`, `${referrerOrigin}/%2e`,
        origin, `${origin}/`, `${origin}/en/contact`, `${origin}/en/%61bout`, `${pageUrl}?fbclid=fixture`, `${pageUrl}#`,
    ])("rejects unsafe referrer %j", referrer => {
        expect(isMetaReferrerAllowed(referrer, policy)).toBe(false);
    });

    it("does not allow an external origin entry to bypass same-origin page review", () => {
        expect(isMetaReferrerAllowed(`${origin}/`, { ...policy, referrerOrigins: [origin] })).toBe(false);
        expect(isMetaReferrerAllowed(pageUrl, { ...policy, approvedPageKeys: ["/es/about"] })).toBe(false);
        expect(isMetaReferrerAllowed(`${referrerOrigin}/`, { ...policy, referrerOrigins: [] })).toBe(false);
    });
});
