import { describe, expect, it } from "vitest";
import { getMetaClientConfig, isMetaPageApproved } from "./meta-config";

const enDigest = "0123456789abcdef".repeat(4);
const esDigest = "fedcba9876543210".repeat(4);
const digests = { "/en/about": enDigest, "/es/about": esDigest };
const campaign = { source: "meta", medium: "paid_social", campaign: "public-site" };
const referrerOrigins = ["https://referrer.example.test", "https://partner.example.test:8443"];

const approved = {
    META_TRACKING_ENABLED: "true",
    META_PRIVACY_APPROVED: "true",
    META_PROVIDER_SETTINGS_CONFIRMED: "true",
    META_PIXEL_ID: "100000000000001",
    META_APPROVED_ORIGIN: "https://example.test",
    META_APPROVED_PAGE_KEYS: "/en/about, /es/about, /en/industries/e-commerce",
    META_APPROVED_CONTENT_DIGESTS: JSON.stringify(digests),
};

const sourceOnly = {
    ...approved,
    META_APPROVED_PAGE_KEYS: "/en/industries/e-commerce, /en/industries/real-estate",
    META_APPROVED_CONTENT_DIGESTS: undefined,
};

describe("Meta activation gates", () => {
    it("requires reviewed expansion content without risking the existing page approvals", () => {
        const env = { ...approved, META_PUBLIC_PAGE_VIEWS_ENABLED: "true", META_EXPANSION_APPROVED_PAGE_KEYS: "/en/services",
            META_EXPANSION_APPROVED_CONTENT_DIGESTS: JSON.stringify({ "/en/services": enDigest }) };
        expect(getMetaClientConfig(env)?.publicPageViews).toBe(true);
        expect(isMetaPageApproved("/en/services", enDigest, env)).toBe(true);
        expect(isMetaPageApproved("/en/services", esDigest, env)).toBe(false);
        const invalid = { ...env, META_EXPANSION_APPROVED_CONTENT_DIGESTS: "{}" };
        expect(getMetaClientConfig(invalid)?.publicPageViews).toBeUndefined();
        expect(isMetaPageApproved("/en/about", enDigest, invalid)).toBe(true);
    });
    it("defaults off and requires each gate to be exactly true", () => {
        expect(getMetaClientConfig({})).toBeNull();
        for (const key of ["META_TRACKING_ENABLED", "META_PRIVACY_APPROVED", "META_PROVIDER_SETTINGS_CONFIRMED"]) {
            for (const value of [undefined, "false", "True", "true "]) {
                const env = { ...approved, [key]: value };
                expect(getMetaClientConfig(env)).toBeNull();
                expect(isMetaPageApproved("/en/about", enDigest, env)).toBe(false);
            }
        }
        expect(getMetaClientConfig(approved)).toEqual({
            pixelId: approved.META_PIXEL_ID,
            origin: approved.META_APPROVED_ORIGIN,
            approvedPageKeys: ["/en/about", "/es/about", "/en/industries/e-commerce"],
            campaigns: [],
            referrerOrigins: [],
        });
    });

    it.each([undefined, "", "123\n", " 123", "123abc"])("rejects invalid pixel ID %j", pixelId => {
        expect(getMetaClientConfig({ ...approved, META_PIXEL_ID: pixelId })).toBeNull();
    });

    it.each([
        undefined, "", "about", "team", "en/about", "/en/team", "/es/hub", "/en/about/", "/en/%61bout",
        "/en/industries/e-commerce,/en/unknown", "/en/industries/e-commerce,", "/en/industries/e-commerce,/en/industries/e-commerce",
    ])("rejects invalid page approval %j", pages => {
        expect(getMetaClientConfig({ ...sourceOnly, META_APPROVED_PAGE_KEYS: pages })).toBeNull();
    });

    it.each([
        undefined, "not a URL", "http://example.test", "https://example.test/about", "https://example.test/?q=value",
        "https://user:pass@example.test", "https://example.test/", "https://example.test:443", "https://EXAMPLE.test",
        "http://127.1:3417", "https://example.test?", "https://example.test#",
    ])("rejects an invalid origin %j", origin => {
        expect(getMetaClientConfig({ ...approved, META_APPROVED_ORIGIN: origin, NODE_ENV: "development" })).toBeNull();
    });

    it("allows HTTP loopback only in a local fixture environment", () => {
        const local = { ...sourceOnly, META_APPROVED_ORIGIN: "http://127.0.0.1:3417" };
        expect(getMetaClientConfig(local)).toBeNull();
        expect(getMetaClientConfig({ ...local, NODE_ENV: "production" })).toBeNull();
        for (const NODE_ENV of ["development", "test"]) {
            expect(getMetaClientConfig({ ...local, NODE_ENV })?.origin).toBe(local.META_APPROVED_ORIGIN);
        }
    });
});

describe("Meta campaign and referral approvals", () => {
    it("returns only the configured client policy", () => {
        expect(getMetaClientConfig({
            ...approved,
            META_APPROVED_CAMPAIGNS: JSON.stringify([campaign]),
            META_APPROVED_REFERRER_ORIGINS: JSON.stringify(referrerOrigins),
        })).toEqual({
            pixelId: approved.META_PIXEL_ID,
            origin: approved.META_APPROVED_ORIGIN,
            approvedPageKeys: ["/en/about", "/es/about", "/en/industries/e-commerce"],
            campaigns: [campaign],
            referrerOrigins,
        });
    });

    it.each([
        "", "null", "[", "{}", "[\"meta\"]",
        JSON.stringify([{ source: "meta", medium: "paid_social" }]),
        JSON.stringify([{ ...campaign, term: "public" }]),
        JSON.stringify([{ ...campaign, medium: 1 }]),
        ...["META", "", "a\n", "person@example.test", "%6deta", "irs-help", "session-token", "ad1234567", "a".repeat(41)]
            .map(source => JSON.stringify([{ ...campaign, source }])),
    ])("fails shut on malformed campaign approvals %j", campaigns => {
        expect(getMetaClientConfig({ ...approved, META_APPROVED_CAMPAIGNS: campaigns })).toBeNull();
    });

    it.each([
        "", "null", "[", "{}", "[1]",
        ...["http://127.0.0.1:3417", "https://REFERRER.example.test", "https://referrer.example.test:443",
            "https://referrer.example.test/", "https://referrer.example.test/exit",
            "https://referrer.example.test?", "https://referrer.example.test#", "https://user@referrer.example.test"]
            .map(origin => JSON.stringify([...referrerOrigins, origin])),
    ])("fails shut on malformed referral approvals %j", origins => {
        expect(getMetaClientConfig({ ...approved, NODE_ENV: "test", META_APPROVED_REFERRER_ORIGINS: origins })).toBeNull();
    });
});

describe("Meta content approval", () => {
    it("requires an exact current digest per localized CMS page", () => {
        expect(isMetaPageApproved("/en/about", enDigest, approved)).toBe(true);
        expect(isMetaPageApproved("/es/about", esDigest, approved)).toBe(true);
        expect(isMetaPageApproved("/en/about", esDigest, approved)).toBe(false);
        expect(isMetaPageApproved("/en/about", undefined, approved)).toBe(false);
        expect(isMetaPageApproved("/es/about", esDigest.toUpperCase(), approved)).toBe(false);
        expect(isMetaPageApproved("/en/%61bout", enDigest, approved)).toBe(false);
        expect(isMetaPageApproved("/en/team", enDigest, approved)).toBe(false);
        expect(isMetaPageApproved("/en/blog", enDigest, approved)).toBe(false);
    });

    it("does not require a digest for explicitly approved source-only pages", () => {
        expect(isMetaPageApproved("/en/industries/e-commerce", undefined, sourceOnly)).toBe(true);
        expect(isMetaPageApproved("/en/industries/real-estate", undefined, sourceOnly)).toBe(true);
        expect(isMetaPageApproved("/es/industries/e-commerce", undefined, sourceOnly)).toBe(false);
        expect(isMetaPageApproved("/en/industries/real-estate", undefined, approved)).toBe(false);
    });

    it.each([
        undefined, "", "null", "[]", "{}", "{",
        JSON.stringify({ "/en/about": enDigest }),
        JSON.stringify({ ...digests, "/es/about": esDigest.toUpperCase() }),
        JSON.stringify({ ...digests, "/en/about": enDigest.slice(1) }),
        JSON.stringify({ ...digests, "/en/about": `${enDigest.slice(1)}\n` }),
        JSON.stringify({ ...digests, "/en/about": 123 }),
        JSON.stringify({ ...digests, "/en/pricing": enDigest }),
        JSON.stringify({ ...digests, "/en/%61bout": enDigest }),
        JSON.stringify({ ...digests, "/en/industries/e-commerce": enDigest }),
        JSON.stringify({ ...digests, ["__proto__"]: enDigest }),
    ])("rejects missing, invalid, or extraneous digest entries %j", contentDigests => {
        const env = { ...approved, META_APPROVED_CONTENT_DIGESTS: contentDigests };
        expect(getMetaClientConfig(env)).toBeNull();
        expect(isMetaPageApproved("/en/about", enDigest, env)).toBe(false);
        expect(isMetaPageApproved("/en/industries/e-commerce", undefined, env)).toBe(false);
    });
});
