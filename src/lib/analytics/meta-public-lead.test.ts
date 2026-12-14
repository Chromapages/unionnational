import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { beginPublicLead, fetchPublicLead, isPublicLeadPage, registerPublicForms } from "./meta-public-lead";
import { META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER } from "./meta-lead-grant";
import { sendMetaImage } from "./meta-browser-events";
import { getMetaFormGrant } from "./meta-consent";

vi.mock("./meta-consent", () => ({ getMetaFormGrant: vi.fn() }));
vi.mock("./meta-browser-events", () => ({ sendMetaImage: vi.fn() }));
const config = {
    origin: window.location.origin, pixelId: "10001", publicFormLeads: true as const,
    campaigns: [], approvedPageKeys: [], referrerOrigins: [],
};
const submit = vi.fn();
beforeEach(() => {
    window.history.replaceState({}, "", "/es/health-check?source=hidden#private");
    vi.mocked(getMetaFormGrant).mockReturnValue("grant");
    vi.stubGlobal("fetch", submit);
    registerPublicForms(config);
});
afterEach(() => {
    window.history.replaceState({}, "", "/");
    vi.resetAllMocks();
    vi.unstubAllGlobals();
    registerPublicForms(null);
});

describe("public inquiry measurement", () => {
    it.each(["en", "es"])("recognizes only reviewed %s forms", locale => {
        for (const route of ["industries/construction", "industries/restaurants", "construction/apply",
            "restaurants/apply", "construction/profit-blueprint", "construction/profitability-assessment",
            "construction-profitability-assessment", "restaurants/profit-leak-assessment", "health-check",
            "tax-savings-analysis/hospitality", "tax-savings-analysis/contractors", "tax-savings-analysis/real-estate",
            "proactive-cfo-assessment", "intake", "contact", "books/the-s-corp-playbook", "books/the-3m-s-to-freedom", "books/the-proactive-cfo-solution", "books/the-restaurant-profit-blueprint", "books/why-the-rich-dont-pay-taxes"]) {
            expect(isPublicLeadPage("/" + locale + "/" + route)).toBe(true);
        }
        for (const route of ["client-intake", "shop/success", "resources", "books/unreviewed", "book", "thank-you", "intake/results"]) {
            expect(isPublicLeadPage("/" + locale + "/" + route)).toBe(false);
        }
        expect(isPublicLeadPage("/scorp-estimator")).toBe(true);
        expect(isPublicLeadPage("/scorp-estimator/results")).toBe(false);
        expect(isPublicLeadPage("/client-intake")).toBe(false);
    });

    it("sends only a site-level Lead before navigation on an accepted delivery", async () => {
        const response = Response.json({ success: true }, { headers: { [META_FORM_PIXEL_HEADER]: config.pixelId } });
        submit.mockResolvedValue(response);
        expect(await fetchPublicLead("/api/survey", { method: "POST", body: "private" })).toBe(response);
        expect(submit.mock.calls[0][1].headers.get(META_FORM_GRANT_HEADER)).toBe("grant");
        expect(sendMetaImage).toHaveBeenCalledExactlyOnceWith(config.pixelId, config.origin + "/", { name: "Lead" });
    });

    it("ignores bare acknowledgements, opt-outs, mismatched pixels and previous documents", async () => {
        submit.mockResolvedValue(Response.json({ success: true }));
        await fetchPublicLead("/api/survey", { method: "POST" });
        const lead = beginPublicLead();
        lead?.accepted("other");
        vi.mocked(getMetaFormGrant).mockReturnValue(null);
        expect(beginPublicLead()).toBeUndefined();
        lead?.accepted(config.pixelId);
        vi.mocked(getMetaFormGrant).mockReturnValue("grant");
        registerPublicForms(null);
        lead?.accepted(config.pixelId);
        expect(sendMetaImage).not.toHaveBeenCalled();
    });

    it("counts fresh acknowledgements separately, ignoring failures, GET and retries", async () => {
        const headers = { [META_FORM_PIXEL_HEADER]: config.pixelId };
        submit.mockResolvedValueOnce(Response.json({}, { headers }))
            .mockResolvedValueOnce(Response.json({}, { headers, status: 503 }))
            .mockResolvedValueOnce(Response.json({ success: true }, { headers }))
            .mockResolvedValueOnce(Response.json({ success: true }))
            .mockResolvedValueOnce(Response.json({ success: true }, { headers }));
        await fetchPublicLead("/api/survey", { method: "GET" });
        await fetchPublicLead("/api/survey", { method: "POST" });
        expect(sendMetaImage).not.toHaveBeenCalled();
        for (let i = 0; i < 3; i++) await fetchPublicLead("/api/survey", { method: "POST" });
        expect(sendMetaImage).toHaveBeenCalledTimes(2);
    });

    it("does not count a soft failure or an estimate without a captured lead", async () => {
        const headers = { [META_FORM_PIXEL_HEADER]: config.pixelId };
        submit.mockResolvedValueOnce(Response.json({ success: false }, { headers }))
            .mockResolvedValueOnce(Response.json({ success: true, lead_captured: false }, { headers }));
        const response = await fetchPublicLead("/api/survey", { method: "POST" });
        expect(await response.json()).toEqual({ success: false });
        window.history.replaceState({}, "", "/scorp-estimator");
        await fetchPublicLead("/api/scorp-estimator", { method: "POST" });
        expect(sendMetaImage).not.toHaveBeenCalled();
    });

    it("never breaks the confirmation or retries if measurement throws", () => {
        vi.mocked(sendMetaImage).mockImplementation(() => { throw new Error("blocked"); });
        const lead = beginPublicLead();
        lead?.accepted(config.pixelId);
        lead?.accepted(config.pixelId);
        expect(sendMetaImage).toHaveBeenCalledTimes(1);
    });
});
