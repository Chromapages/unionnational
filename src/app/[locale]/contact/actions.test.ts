import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ forward: vi.fn(), rate: vi.fn(), headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => mocks.headers }));
vi.mock(import("@/lib/intake/shared"), async (importOriginal) => ({
  ...(await importOriginal()),
  normalizePhone: (phone?: string) => phone,
  forwardToGhl: mocks.forward,
}));
vi.mock("@/lib/security/rate-limiter", () => ({
  contactRateLimitKey: (email: string) => `hashed:${email.toLowerCase()}`,
  checkRateLimit: mocks.rate,
}));
vi.mock("@/lib/observability/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { submitContactForm } from "./actions";
import { logger } from "@/lib/observability/logger";
import { POST } from "@/app/api/contact/route";
import { LeadDeliveryError } from "@/lib/leads/delivery";
import { META_FORM_COOKIE, META_FORM_GRANT_HEADER } from "@/lib/analytics/meta-lead-grant";

function form(email = "ava@example.test") {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    goal: "partnership", clientType: "business", firstName: "Ava", lastName: "Rivera",
    email, phone: "5550101234", message: "Please call after 2 p.m.", privacy: "true", locale: "es",
    submissionId: "e31f71d6-7c1a-4de1-807d-a7332927ae53",
  })) data.set(key, value);
  return data;
}

describe("contact form delivery", () => {
  beforeEach(() => {
    mocks.forward.mockReset().mockResolvedValue(new Response(null, { status: 202 }));
    mocks.rate.mockReset().mockResolvedValue({ success: true, resetTime: Date.now() + 60_000 });
    vi.mocked(logger.info).mockClear();
    mocks.headers = new Headers();
  });
  afterEach(() => vi.unstubAllEnvs());

  function browserPost(data: FormData, origin?: string) {
    const headers = new Headers({ "content-type": "application/json" });
    if (origin) headers.set("origin", origin);
    mocks.headers = headers;
    return POST(new Request("http://localhost:3000/api/contact", {
      method: "POST", headers, body: JSON.stringify(Object.fromEntries(data)),
    }));
  }

  it("exposes only recorded acknowledgement to the standard browser transport", async () => {
    const data = form();
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "http://localhost:3000");
    const origin = "http://localhost:3000";
    const pending = Promise.withResolvers<Response>();
    mocks.forward.mockReturnValueOnce(pending.promise);
    let returned = false;
    const first = browserPost(data, origin).finally(() => { returned = true; });
    await vi.waitFor(() => expect(mocks.forward).toHaveBeenCalledOnce());
    expect(returned).toBe(false);
    pending.reject(new LeadDeliveryError(503, "Synthetic ambiguous delivery"));
    const unconfirmed = await first;
    expect(unconfirmed.status).toBe(503);
    expect(await unconfirmed.json()).toEqual({ acknowledged: false });
    const accepted = await browserPost(data, origin);
    expect(accepted.headers.get("cache-control")).toContain("no-store");
    expect(await accepted.json()).toEqual({ acknowledged: true });
  });

  it("does not accept a trap, a missing identity, an industry marker or a foreign request", async () => {
    const data = form();
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "http://localhost:3000");
    const origin = "http://localhost:3000";
    expect((await browserPost(data)).status).toBe(403);
    expect((await browserPost(data, "https://another.example.test")).status).toBe(400);
    data.set("_hpt", "synthetic");
    expect(await (await browserPost(data, origin)).json()).toEqual({ acknowledged: false });
    data.delete("_hpt");
    data.set("industry", "construction");
    expect((await browserPost(data, origin)).status).toBe(400);
    data.delete("industry");
    data.delete("submissionId");
    expect((await browserPost(data, origin)).status).toBe(400);
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it.each([undefined, "", "   ", "not-a-uuid"])("rejects API identity %s before delivery", async (identity) => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "http://localhost:3000");
    const data = form();
    if (identity === undefined) data.delete("submissionId");
    else data.set("submissionId", identity);
    expect((await browserPost(data, "http://localhost:3000")).status).toBe(400);
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("preserves an identity conflict at the API boundary", async () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "http://localhost:3000");
    mocks.forward.mockRejectedValueOnce(new LeadDeliveryError(409, "Synthetic identity conflict"));
    const response = await browserPost(form(), "http://localhost:3000");
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ acknowledged: false });
  });

  it("accepts the local preview's 127.0.0.1 origin with a localhost base on the same port", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "http://localhost:3000");
    mocks.headers = new Headers({ origin: "http://127.0.0.1:3000", "sec-fetch-site": "same-origin" });
    expect(await submitContactForm(null, form())).toEqual({ status: "success", acknowledged: true });
    expect(mocks.forward).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["development", "http://127.0.0.1:3001", "same-origin"],
    ["development", "http://127.0.0.1:3000", "cross-site"],
    ["development", "http://127.0.0.1:3000", "same-site"],
    ["development", "https://127.0.0.1:3000", "same-origin"],
    ["development", "http://evil.example.test:3000", "same-origin"],
    ["production", "http://127.0.0.1:3000", "same-origin"],
  ])("keeps unapproved %s origin %s (%s) out of GHL", async (env, origin, fetchSite) => {
    vi.stubEnv("NODE_ENV", env);
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "http://localhost:3000");
    mocks.headers = new Headers({ origin, "sec-fetch-site": fetchSite });
    expect(await submitContactForm(null, form())).toEqual({ status: "error", message: "Submission origin is not allowed" });
    expect(logger.warn).toHaveBeenCalledWith("Contact ingress rejected", { status: 403 });
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("forwards the message, client type and Spanish source without logging the email", async () => {
    expect(await submitContactForm(null, form())).toEqual({ status: "success", acknowledged: true });
    expect(mocks.forward.mock.calls[0][0]).toMatchObject({
      sourcePage: "/es/contact", meta: { locale: "es" },
      intent: { clientType: "business", message: "Please call after 2 p.m." },
      submissionId: "e31f71d6-7c1a-4de1-807d-a7332927ae53",
    });
    expect(JSON.stringify(vi.mocked(logger.info).mock.calls)).not.toContain("ava@example.test");
  });

  it("uses independent validated contacts for quotas and preserves failure state", async () => {
    mocks.forward.mockResolvedValue(new Response(null, { status: 500 }));
    expect((await submitContactForm(null, form("ava@example.test"))).status).toBe("error");
    expect((await submitContactForm(null, form("bea@example.test"))).status).toBe("error");
    expect(mocks.rate.mock.calls.map((call) => call[0]).filter((key) => key.startsWith("hashed:"))).toEqual(["hashed:ava@example.test", "hashed:bea@example.test"]);
  });

  it("rejects oversized contact data and message before forwarding", async () => {
    const data = form();
    data.set("firstName", "X".repeat(101));
    data.set("message", "X".repeat(2_001));
    expect((await submitContactForm(null, data)).status).toBe("error");
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("stops at unavailable ingress or contact quota without claiming delivery", async () => {
    mocks.rate.mockRejectedValueOnce(new Error("synthetic shared-store outage"));
    expect((await submitContactForm(null, form())).status).toBe("error");
    expect(mocks.forward).not.toHaveBeenCalled();
    mocks.rate.mockImplementation(async (key: string) => ({ success: !key.startsWith("hashed:"), resetTime: Date.now() + 60_000 }));
    expect((await submitContactForm(null, form())).status).toBe("error");
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("silently accepts a bot trap without forwarding or spending a contact quota", async () => {
    const data = form(); data.set("_hpt", "synthetic-bot");
    expect(await submitContactForm(null, data)).toEqual({ status: "success" });
    expect(mocks.forward).not.toHaveBeenCalled();
    expect(mocks.rate.mock.calls.some(([key]) => String(key).startsWith("hashed:"))).toBe(false);
  });

  it("requires explicit privacy agreement and rejects uploaded message data", async () => {
    const missingConsent = form(); missingConsent.delete("privacy");
    expect((await submitContactForm(null, missingConsent)).status).toBe("error");
    const attachment = form(); attachment.set("message", new File(["synthetic content"], "synthetic.txt"));
    expect((await submitContactForm(null, attachment)).status).toBe("error");
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("preserves a minimal English request and ignores whitespace-only honeypots", async () => {
    const data = form();
    for (const key of ["phone", "message", "locale", "submissionId"]) data.delete(key);
    data.set("goal", "tax-reduction"); data.set("_hpt", "   ");
    expect(await submitContactForm(null, data)).toEqual({ status: "success", acknowledged: true });
    expect(mocks.forward.mock.calls[0][0]).toMatchObject({ sourcePage: "/en/contact", intent: { primaryServiceInterest: "TAX_PLANNING", message: undefined } });
    expect(mocks.forward.mock.calls[0][0].contact.phone).toBeUndefined();
    expect(mocks.forward.mock.calls[0][0].business).toBeUndefined();
  });

  it("marks only a newly accepted industry inquiry for measurement", async () => {
    const data = form();
    data.set("industry", "construction");
    data.set("goal", "industry-inquiry");
    const headers = new Headers({ "X-Lead-Receipt": "internal", "X-Lead-Confirmed": "1" });
    mocks.forward.mockResolvedValueOnce(new Response(null, { status: 202, headers }));
    expect(await submitContactForm(null, data)).toEqual({ status: "success", newlyAccepted: true });
    headers.set("X-Lead-Duplicate", "true");
    mocks.forward.mockResolvedValueOnce(new Response(null, { status: 202, headers }));
    expect(await submitContactForm(null, data)).toEqual({ status: "success" });
  });

  it("validates the industry measurement grant without sharing it with the receiver", async () => {
    const origin = "https://example.test";
    for (const [key, value] of Object.entries({
      NEXT_PUBLIC_BASE_URL: origin, META_APPROVED_ORIGIN: origin, META_PIXEL_ID: "1234",
      META_TRACKING_ENABLED: "true", META_PRIVACY_APPROVED: "true", META_PROVIDER_SETTINGS_CONFIRMED: "true",
      META_CONTACT_SDK_ENABLED: "true", META_PUBLIC_FORM_LEADS_ENABLED: "true",
      META_APPROVED_PAGE_KEYS: "/en/contact,/es/contact", META_CONTACT_SDK_SIGNING_KEY: "1".repeat(64),
      UPSTASH_REDIS_REST_URL: "https://example.test", UPSTASH_REDIS_REST_TOKEN: "synthetic",
    })) vi.stubEnv(key, value);
    const grant = crypto.randomUUID() + "." + (Date.now() + 60_000);
    const data = form();
    data.set("industry", "restaurants");
    data.set("goal", "industry-inquiry");
    data.set(META_FORM_GRANT_HEADER, grant);
    mocks.headers = new Headers({ origin, "sec-fetch-site": "same-origin", cookie: META_FORM_COOKIE + "=" + grant });
    mocks.forward.mockResolvedValue(new Response(null, { status: 202, headers: { "X-Lead-Receipt": "internal", "X-Lead-Confirmed": "1" } }));
    expect(await submitContactForm(null, data)).toEqual({ status: "success", newlyAccepted: true, formPixel: "1234" });
    expect(JSON.stringify(mocks.forward.mock.calls)).not.toContain(grant);
    mocks.headers.delete("cookie");
    expect(await submitContactForm(null, data)).toEqual({ status: "success", newlyAccepted: true });
  });

  it.each([["restaurants", "HOSPITALITY"], ["construction", "CONSTRUCTION"]])("preserves %s context without assigning a service", async (industry, expectedIndustry) => {
    const data = form();
    data.set("industry", industry);
    data.set("goal", "industry-inquiry");
    data.set("sourcePage", "/forged-source");
    data.set("primaryServiceInterest", "FRACTIONAL_CFO");
    expect(await submitContactForm(null, data)).toEqual({ status: "success" });
    const payload = mocks.forward.mock.calls[0][0];
    expect(payload).toMatchObject({
      sourcePage: `/es/industries/${industry}`,
      business: { industry: expectedIndustry },
      intent: { clientType: "business", message: "Please call after 2 p.m." },
      submissionId: data.get("submissionId"),
    });
    expect(payload.intent.primaryServiceInterest).toBeUndefined();
    expect(payload.contact.tags).toBeUndefined();
    expect(payload.business.annual_revenue_band).toBeUndefined();
  });

  it.each([
    ["unrecognized", "industry-inquiry"],
    ["restaurants", "partnership"],
    [undefined, "industry-inquiry"],
  ])("rejects unsupported industry/goal combinations %s / %s", async (industry, goal) => {
    const data = form();
    if (industry) data.set("industry", industry);
    data.set("goal", goal);
    expect((await submitContactForm(null, data)).status).toBe("error");
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("contains delivery exceptions without returning provider details to the browser", async () => {
    mocks.forward.mockRejectedValue(new Error("synthetic confidential provider detail"));
    expect(await submitContactForm(null, form())).toEqual({ status: "error", message: "An unexpected error occurred.", unconfirmed: true });
  });
});
