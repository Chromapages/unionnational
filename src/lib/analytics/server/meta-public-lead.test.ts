import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { publicLeadHeaders } from "./meta-public-lead";
import { META_FORM_COOKIE, META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER } from "../meta-lead-grant";

const origin = "https://example.test";
const pixelId = "100000000000001";
function request() {
    const grant = crypto.randomUUID() + "." + (Date.now() + 60000);
    return new Request(origin + "/api/survey", {
        method: "POST",
        headers: { origin, "sec-fetch-site": "same-origin", [META_FORM_GRANT_HEADER]: grant, cookie: META_FORM_COOKIE + "=" + grant },
    });
}
function accepted() {
    return new Response(null, { status: 202, headers: { "X-Lead-Receipt": "internal", "X-Lead-Confirmed": "1" } });
}
beforeEach(() => {
    const settings = {
        META_TRACKING_ENABLED: "true", META_PRIVACY_APPROVED: "true", META_PROVIDER_SETTINGS_CONFIRMED: "true",
        META_PIXEL_ID: pixelId, META_APPROVED_ORIGIN: origin, META_APPROVED_PAGE_KEYS: "/en/contact,/es/contact",
        META_CONTACT_SDK_ENABLED: "true", META_CONTACT_SDK_SIGNING_KEY: "1".repeat(64),
        UPSTASH_REDIS_REST_URL: "https://example.test", UPSTASH_REDIS_REST_TOKEN: "fixture",
        META_PUBLIC_FORM_LEADS_ENABLED: "true",
    };
    for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("new delivery only", () => {
    it("returns just the existing dataset when activated and consent matches", () => {
        expect(publicLeadHeaders(request(), accepted())).toEqual({
            [META_FORM_PIXEL_HEADER]: pixelId, "Cache-Control": "private, no-store",
        });
    });
    it("does not label duplicates, failures or honeypot acknowledgements", () => {
        const duplicate = accepted();
        duplicate.headers.set("X-Lead-Duplicate", "true");
        expect(publicLeadHeaders(request(), duplicate)).toBeUndefined();
        expect(publicLeadHeaders(request(), new Response(null, { status: 503 }))).toBeUndefined();
        expect(publicLeadHeaders(request(), Response.json({ success: true }))).toBeUndefined();
    });
    it.each(["origin", "sec-fetch-site", "cookie", META_FORM_GRANT_HEADER])("requires %s", name => {
        const req = request();
        req.headers.delete(name);
        expect(publicLeadHeaders(req, accepted())).toBeUndefined();
    });
    it.each(["META_PUBLIC_FORM_LEADS_ENABLED", "META_PRIVACY_APPROVED", "META_PROVIDER_SETTINGS_CONFIRMED", "META_CONTACT_SDK_ENABLED"])("requires %s", name => {
        vi.stubEnv(name, "false");
        expect(publicLeadHeaders(request(), accepted())).toBeUndefined();
    });
});
