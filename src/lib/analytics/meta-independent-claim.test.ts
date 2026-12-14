import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { trackMetaContactLead } from "@/components/seo/MetaPixel";
import { sendMetaImage } from "./meta-browser-events";
import { getMetaFormGrant, getMetaLeadGrant } from "./meta-consent";
import { beginContactClaim, reportMetaContactLead } from "./meta-contact-lead-client";
import { META_ATTEMPT_HEADER, META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER, META_LEAD_GRANT_HEADER, META_PATH_HEADER } from "./meta-lead-grant";
import { beginPublicLead, fetchPublicLead, registerPublicForms } from "./meta-public-lead";

vi.mock("@/components/seo/MetaPixel", () => ({ trackMetaContactLead: vi.fn() }));
vi.mock("./meta-browser-events", () => ({ sendMetaImage: vi.fn() }));
vi.mock("./meta-consent", () => ({
    getMetaFormGrant: vi.fn(),
    getMetaLeadGrant: vi.fn(),
    subscribeMetaConsent: () => () => {},
}));

const config = {
    origin: window.location.origin, pixelId: "10001", publicFormLeads: true as const,
    independentLeads: "all" as const, contactLeadEnabled: true as const,
    campaigns: [], approvedPageKeys: [], referrerOrigins: [],
};
const request = vi.fn();
const path = "/es/health-check";
const permission = () => Response.json({ pixelId: config.pixelId });

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", request);
    vi.mocked(getMetaFormGrant).mockReturnValue("forms");
    vi.mocked(getMetaLeadGrant).mockReturnValue("contact");
    window.history.replaceState({}, "", path + "?ignored=true#private");
    registerPublicForms(config);
});
afterEach(() => {
    window.dispatchEvent(new Event("pagehide"));
    registerPublicForms(null);
    window.history.replaceState({}, "", "/");
    vi.useRealTimers();
    vi.resetAllMocks();
    vi.unstubAllGlobals();
});

it("reports before the receiver replies and ignores a late legacy authorization", async () => {
    let release!: (response: Response) => void;
    request.mockReturnValueOnce(new Promise<Response>(resolve => { release = resolve; }))
        .mockResolvedValueOnce(new Response(null, { status: 202 }))
        .mockResolvedValueOnce(permission());
    const pending = fetchPublicLead("/api/survey", { method: "POST", body: "fixture" });
    const headers = request.mock.calls[0][1].headers;
    expect(headers.get(META_PATH_HEADER)).toBe(path);
    expect(request.mock.calls[0][1].body).toBe("fixture");
    await vi.advanceTimersByTimeAsync(749);
    expect(sendMetaImage).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    const attempt = headers.get(META_ATTEMPT_HEADER);
    expect(attempt).toMatch(/^[a-f0-9-]{36}$/);
    expect(request.mock.calls[2][0]).toBe("/api/analytics/meta/lead/claim");
    expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({ attempt, path });
    expect(sendMetaImage).toHaveBeenCalledExactlyOnceWith(config.pixelId, config.origin + "/", { name: "Lead" });
    release(Response.json({ success: true }, { headers: { [META_FORM_PIXEL_HEADER]: config.pixelId } }));
    expect((await pending).ok).toBe(true);
    expect(sendMetaImage).toHaveBeenCalledTimes(1);
});

it.each([400, 409, 429, 503])("applies local rejection and outage rules for %i", async status => {
    request.mockResolvedValueOnce(new Response(null, { status })).mockResolvedValueOnce(permission());
    const response = await fetchPublicLead("/api/survey", { method: "POST" });
    expect(response.status).toBe(status);
    await vi.advanceTimersByTimeAsync(8000);
    expect(sendMetaImage).toHaveBeenCalledTimes(status === 503 ? 1 : 0);
});

it.each(["navigate", "revoke", "lost", "ambiguous", "denied", "pending"])("stops safely on %s", async scenario => {
    if (scenario === "pending") request.mockImplementation(() => new Response(null, { status: 202 }));
    else if (scenario === "lost") request.mockRejectedValueOnce(new Error("fixture"));
    else if (scenario === "ambiguous") request.mockResolvedValueOnce(Response.json({ pixelId: config.pixelId, eventId: "extra" }));
    else if (scenario === "denied") request.mockResolvedValueOnce(new Response(null, { status: 403 }));
    else request.mockResolvedValueOnce(permission());
    const lead = beginPublicLead();
    if (scenario === "navigate") window.history.replaceState({}, "", "/en/contact");
    if (scenario === "revoke") vi.mocked(getMetaFormGrant).mockReturnValue(null);
    await vi.advanceTimersByTimeAsync(12000);
    lead?.accepted(config.pixelId);
    expect(request).toHaveBeenCalledTimes(scenario === "pending" ? 5 : ["navigate", "revoke"].includes(scenario) ? 0 : 1);
    expect(sendMetaImage).not.toHaveBeenCalled();
});

it("reserves expanded Contact for the image path with both grants", async () => {
    window.history.replaceState({}, "", "/es/contact");
    expect(beginContactClaim(config, "/es/contact", "contact")).toBeUndefined();
    request.mockResolvedValueOnce(permission());
    const lead = beginPublicLead("contact");
    expect(lead?.claim).toBeDefined();
    await vi.advanceTimersByTimeAsync(250);
    expect(request.mock.calls[0][1].headers).toMatchObject({
        [META_FORM_GRANT_HEADER]: "forms", [META_LEAD_GRANT_HEADER]: "contact",
    });
    expect(sendMetaImage).toHaveBeenCalledTimes(1);
    expect(trackMetaContactLead).not.toHaveBeenCalled();
});

it("uses the SDK alone for Contact-only consent and suppresses the legacy receipt", async () => {
    window.history.replaceState({}, "", "/en/contact");
    vi.mocked(getMetaFormGrant).mockReturnValue(null);
    const eventId = crypto.randomUUID();
    request.mockResolvedValueOnce(Response.json({ eventId }));
    beginContactClaim(config, "/en/contact", "contact");
    await vi.advanceTimersByTimeAsync(250);
    await reportMetaContactLead("legacy", "contact", config, "/en/contact");
    expect(request).toHaveBeenCalledTimes(1);
    expect(trackMetaContactLead).toHaveBeenCalledExactlyOnceWith(config.pixelId, "/en/contact", "contact", eventId);
    expect(sendMetaImage).not.toHaveBeenCalled();
});

it("leaves the legacy path intact away from Contact during a pilot", async () => {
    registerPublicForms({ ...config, independentLeads: "contact" });
    const lead = beginPublicLead();
    expect(lead?.claim).toBeUndefined();
    lead?.accepted(config.pixelId);
    expect(sendMetaImage).toHaveBeenCalledTimes(1);
    expect(request).not.toHaveBeenCalled();
});
