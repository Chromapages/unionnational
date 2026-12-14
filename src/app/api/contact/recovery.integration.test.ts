import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { META_CONSENT_TTL_MS, META_LEAD_COOKIE, META_LEAD_GRANT_HEADER } from "@/lib/analytics/meta-lead-grant";
import { META_FORM_COOKIE, META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER } from "@/lib/analytics/meta-lead-grant";

// Real API -> action -> ingress -> delivery; only configuration, quota and receiver are synthetic.
const fixture = vi.hoisted(() => ({
    info: vi.fn(),
    headers: new Headers({ origin: "https://contact.example.test", "content-type": "application/json" }),
    rate: vi.fn(), receiver: vi.fn(), warn: vi.fn(), claim: vi.fn(),
}));
vi.mock("@upstash/redis", () => ({ Redis: class { set = fixture.claim; } }));
vi.mock("next/headers", () => ({ headers: async () => fixture.headers }));
vi.mock("@/lib/config/env", () => ({ getEnv: (key: string) => ({
    NEXT_PUBLIC_BASE_URL: "https://contact.example.test",
    GHL_WEBHOOK_URL: "https://receiver.example.test/contact",
})[key] }));
vi.mock("@/lib/security/rate-limiter", () => ({
    contactRateLimitKey: (email: string) => `synthetic:${email}`,
    checkRateLimit: fixture.rate,
}));
vi.mock("@/lib/observability/logger", () => ({ logger: { info: fixture.info, error: vi.fn(), warn: fixture.warn } }));

beforeEach(() => {
    vi.resetModules();
    fixture.rate.mockReset().mockResolvedValue({ success: true, resetTime: Date.now() + 60_000 });
    fixture.receiver.mockReset().mockResolvedValue(new Response(null, { status: 202 }));
    fixture.warn.mockClear();
    fixture.info.mockClear();
    fixture.claim.mockReset();
    vi.stubGlobal("fetch", fixture.receiver);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function answers() {
    return { submissionId: crypto.randomUUID(), goal: "tax-reduction", clientType: "business", firstName: "Synthetic", lastName: "Contact", email: "synthetic@example.test", message: "Original answers", privacy: "true", locale: "en" };
}
async function post(data: ReturnType<typeof answers>, headers = fixture.headers) {
    const { POST } = await import("./route");
    return POST(new Request("https://contact.example.test/api/contact", { method: "POST", headers, body: JSON.stringify(data) }));
}

describe("synthetic Contact recovery across the delivery boundary", () => {
    it("delivers normally, deduplicates exact retries and rejects changed answers on an accepted identity", async () => {
        const data = answers();
        expect(await (await post(data)).json()).toEqual({ acknowledged: true });
        expect(await (await post(data)).json()).toEqual({ acknowledged: true });
        expect((await post({ ...data, message: "Changed answers" })).status).toBe(409);
        expect(fixture.receiver).toHaveBeenCalledOnce();
        expect(fixture.receiver.mock.calls[0][0]).toBe("https://receiver.example.test/contact");
    });

    it("allows changed answers with the same ID after a pre-delivery quota rejection", async () => {
        const data = answers();
        fixture.rate.mockResolvedValueOnce({ success: false, resetTime: Date.now() + 60_000 });
        expect((await post(data)).status).toBe(400);
        expect(fixture.receiver).not.toHaveBeenCalled();
        expect(await (await post({ ...data, message: "Corrected answers" })).json()).toEqual({ acknowledged: true });
        expect(fixture.receiver).toHaveBeenCalledOnce();
        expect(JSON.parse(fixture.receiver.mock.calls[0][1].body).intent.message).toBe("Corrected answers");
    });

    it("holds pending and uncertain requests, rejects changed answers, then recovers only after receiver evidence", async () => {
        const data = answers();
        const pending = Promise.withResolvers<Response>();
        fixture.receiver.mockReturnValueOnce(pending.promise);
        const first = post(data);
        await vi.waitFor(() => expect(fixture.receiver).toHaveBeenCalledOnce());
        expect((await post(data)).status).toBe(503);
        expect((await post({ ...data, message: "Changed while pending" })).status).toBe(409);
        pending.reject(new TypeError("Synthetic lost acknowledgement"));
        expect((await first).status).toBe(503);
        expect((await post(data)).status).toBe(503);
        expect((await post({ ...data, message: "Changed while uncertain" })).status).toBe(409);
        expect(fixture.receiver).toHaveBeenCalledOnce();
        const receipt = fixture.warn.mock.calls.find(([, context]) => context?.receipt)?.[1].receipt;
        const { reconcileLeadDelivery } = await import("@/lib/leads/delivery");
        expect(await reconcileLeadDelivery(receipt, "accepted", "synthetic receiver acknowledgement")).toBe(true);
        expect(await (await post(data)).json()).toEqual({ acknowledged: true });
        expect(fixture.receiver).toHaveBeenCalledOnce();
    });

    it("resends the exact payload only after an operator proves non-delivery", async () => {
        const data = answers();
        fixture.receiver.mockRejectedValueOnce(new TypeError("Synthetic transport failure"));
        expect((await post(data)).status).toBe(503);
        const receipt = fixture.warn.mock.calls.find(([, context]) => context?.receipt)?.[1].receipt;
        const { reconcileLeadDelivery } = await import("@/lib/leads/delivery");
        expect(await reconcileLeadDelivery(receipt, "not_delivered", "synthetic confirmed non-delivery")).toBe(true);
        expect((await post({ ...data, message: "Changed answers" })).status).toBe(409);
        expect(await (await post(data)).json()).toEqual({ acknowledged: true });
        expect(fixture.receiver).toHaveBeenCalledTimes(2);
    });
});

describe("Browser Lead claim after new Contact delivery", () => {
    const origin = "https://contact.example.test";
    const setup = () => {
        for (const [name, value] of Object.entries({
            META_TRACKING_ENABLED: "true", META_PRIVACY_APPROVED: "true", META_PROVIDER_SETTINGS_CONFIRMED: "true",
            META_APPROVED_ORIGIN: origin, META_PIXEL_ID: "1234", META_APPROVED_PAGE_KEYS: "/en/contact,/es/contact",
            META_CONTACT_SDK_ENABLED: "true", META_CONTACT_SDK_SIGNING_KEY: "a".repeat(64),
            UPSTASH_REDIS_REST_URL: "https://store.example.test", UPSTASH_REDIS_REST_TOKEN: "synthetic",
        })) vi.stubEnv(name, value);
        const claims = new Set<string>();
        fixture.claim.mockImplementation(async (key: string) => {
            if (claims.has(key)) return null;
            claims.add(key);
            return "OK";
        });
    };
    const browser = (locale = "en", expiresAt = Date.now() + META_CONSENT_TTL_MS) => {
        const grant = `${crypto.randomUUID()}.${expiresAt}`;
        const headers = new Headers(fixture.headers);
        headers.set("referer", `${origin}/${locale}/contact`);
        headers.set("sec-fetch-site", "same-origin");
        headers.set("cookie", `${META_LEAD_COOKIE}=${grant}`);
        headers.set(META_LEAD_GRANT_HEADER, grant);
        return headers;
    };
    const redeem = async (receipt: string, headers: Headers) => {
        const { POST } = await import("../analytics/meta/lead/claim/route");
        return POST(new Request(`${origin}/api/analytics/meta/lead/claim`, {
            method: "POST", headers, body: JSON.stringify({ receipt }),
        }));
    };

    it.each(["en", "es"].flatMap(locale => ["tax-reduction", "audit-defense", "restructure", "partnership"].map(goal => [locale, goal])))(
        "allows one browser Lead claim for %s %s after a new CRM acknowledgment", async (locale, goal) => {
        setup();
        const form = { ...answers(), goal, locale };
        const headers = browser(locale);
        const { measurementReceipt } = await (await post(form, headers)).json();
        expect(measurementReceipt).toEqual(expect.any(String));
        expect(JSON.parse(Buffer.from(measurementReceipt.split(".")[0], "base64url").toString("utf8"))).toEqual({
            id: expect.stringMatching(/^[\da-f-]{36}$/), path: `/${locale}/contact`, expiresAt: expect.any(Number),
        });
        expect(fixture.receiver.mock.calls.map(([url]) => url)).toEqual(["https://receiver.example.test/contact"]);
        expect(await (await post({ ...form, submissionId: crypto.randomUUID() }, headers)).json()).toEqual({ acknowledged: true });
        const claims = await Promise.all([redeem(measurementReceipt, headers), redeem(measurementReceipt, headers)]);
        expect(claims.map(response => response.status).sort()).toEqual([200, 409]);
        expect(await claims.find(response => response.ok)?.json()).toEqual({
            eventId: expect.stringMatching(/^[\da-f-]{36}$/),
        });
        expect(fixture.claim).toHaveBeenCalledWith(expect.any(String), 1, { nx: true, ex: 120 });
        expect(fixture.receiver).toHaveBeenCalledOnce();
    });

    it.each(["en", "es"])("distinguishes empty 200 and duplicate on %s without counting either", async locale => {
        setup();
        vi.stubEnv("META_PUBLIC_FORM_LEADS_ENABLED", "true");
        const form = { ...answers(), goal: "partnership", locale };
        const headers = browser(locale);
        fixture.receiver.mockResolvedValueOnce(new Response(null, { status: 200 }));
        for (const delivery of ["transport-only", "duplicate"]) {
            fixture.info.mockClear();
            expect(await (await post(form, headers)).json()).toEqual({ acknowledged: true });
            expect(fixture.info.mock.calls.filter(([message]) =>
                message === "Contact form submitted" || message === "Contact measurement")).toEqual([
                ["Contact form submitted", { delivery, newlyAccepted: false }],
                ["Contact measurement", { route: "sdk", outcome: "delivery-suppressed" }],
            ]);
        }
        expect(fixture.receiver).toHaveBeenCalledOnce();
    });

    it.each(["contact-grant", "page-context", "issued"])("identifies SDK outcome %s after confirmation", async outcome => {
        setup();
        vi.stubEnv("META_PUBLIC_FORM_LEADS_ENABLED", "true");
        fixture.receiver.mockResolvedValueOnce(Response.json({ accepted: true }));
        const headers = browser();
        if (outcome === "contact-grant") headers.delete("cookie");
        if (outcome === "page-context") headers.set("referer", origin + "/");
        const response = await post(answers(), headers);
        expect(Boolean((await response.json()).measurementReceipt)).toBe(outcome === "issued");
        expect(fixture.info).toHaveBeenCalledWith("Contact form submitted", { delivery: "confirmed", newlyAccepted: true });
        expect(fixture.info).toHaveBeenCalledWith("Contact measurement", { route: "sdk", outcome });
    });

    it.each(["default", "denied", "expired", "referrer", "query", "disabled", "one locale", "honeypot", "invalid", "crm failure"])(
        "issues no receipt for %s", async condition => {
            setup();
            const headers = browser("en", condition === "expired" ? Date.now() - 1 : undefined);
            const form = { ...answers(), goal: "restructure", _hpt: "" };
            if (condition === "default") headers.delete(META_LEAD_GRANT_HEADER);
            if (condition === "denied") headers.delete("cookie");
            if (condition === "referrer") headers.set("referer", `${origin}/en/book`);
            if (condition === "query") headers.set("referer", `${origin}/en/contact?fbclid=synthetic`);
            if (condition === "disabled") vi.stubEnv("META_CONTACT_SDK_ENABLED", "false");
            if (condition === "one locale") vi.stubEnv("META_APPROVED_PAGE_KEYS", "/en/contact");
            if (condition === "honeypot") form._hpt = "bot";
            if (condition === "invalid") form.email = "bad-address";
            if (condition === "crm failure") fixture.receiver.mockResolvedValueOnce(new Response(null, { status: 503 }));
            expect((await (await post(form, headers)).json()).measurementReceipt).toBeUndefined();
            expect(fixture.claim).not.toHaveBeenCalled();
        });

    it.each(["en", "es"])("selects only the expanded transport for a fresh %s inquiry with both grants", async locale => {
        setup();
        vi.stubEnv("META_PUBLIC_FORM_LEADS_ENABLED", "true");
        fixture.receiver.mockResolvedValueOnce(Response.json({ accepted: true }));
        const headers = browser(locale);
        const grant = crypto.randomUUID() + "." + (Date.now() + 60_000);
        headers.set(META_FORM_GRANT_HEADER, grant);
        headers.set("cookie", headers.get("cookie") + "; " + META_FORM_COOKIE + "=" + grant);
        headers.set("referer", origin + "/" + locale + "/contact?topic=synthetic");
        const data = { ...answers(), locale };
        const first = await post(data, headers);
        expect(first.headers.get(META_FORM_PIXEL_HEADER)).toBe("1234");
        expect(fixture.info).toHaveBeenCalledWith("Contact measurement", { route: "pixel", outcome: "issued" });
        expect(await first.json()).toEqual({ acknowledged: true });
        const retry = await post(data, headers);
        expect(retry.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
        expect(fixture.info).toHaveBeenCalledWith("Contact measurement", { route: "pixel", outcome: "delivery-suppressed" });
        expect(await retry.json()).toEqual({ acknowledged: true });
        expect(fixture.receiver).toHaveBeenCalledOnce();
        expect(fixture.receiver.mock.calls[0][1].body).not.toContain(grant);
    });

    it("withholds both transports when a requested expanded grant is missing its cookie", async () => {
        setup();
        fixture.receiver.mockResolvedValueOnce(Response.json({ accepted: true }));
        vi.stubEnv("META_PUBLIC_FORM_LEADS_ENABLED", "true");
        const headers = browser();
        headers.set(META_FORM_GRANT_HEADER, crypto.randomUUID() + "." + (Date.now() + 60_000));
        const response = await post(answers(), headers);
        expect(response.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
        expect(fixture.info).toHaveBeenCalledWith("Contact measurement", { route: "pixel", outcome: "public-gate" });
        expect(await response.json()).toEqual({ acknowledged: true });
    });

    it("rejects changed or withdrawn grants, tampered receipts, and expired receipts", async () => {
        setup();
        const headers = browser();
        const { measurementReceipt } = await (await post({ ...answers(), goal: "restructure" }, headers)).json();
        expect(measurementReceipt).toEqual(expect.any(String));
        const withdrawn = new Headers(headers);
        withdrawn.delete("cookie");
        const tampered = measurementReceipt.replace(/^./, measurementReceipt.startsWith("e") ? "b" : "e");
        const responses = await Promise.all([redeem(measurementReceipt, browser()), redeem(measurementReceipt, withdrawn), redeem(tampered, headers)]);
        expect(responses.map(response => response.status)).toEqual([409, 409, 409]);
        const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 46_000);
        try { expect((await redeem(measurementReceipt, headers)).status).toBe(409); } finally { clock.mockRestore(); }
        expect(fixture.claim).not.toHaveBeenCalled();
        expect(fixture.receiver).toHaveBeenCalledOnce();
    });

    it("preserves a successful Contact acknowledgment when the claim store is unavailable", async () => {
        setup();
        const headers = browser();
        const form = { ...answers(), goal: "restructure" };
        const accepted = await (await post(form, headers)).json();
        expect(accepted).toMatchObject({ acknowledged: true, measurementReceipt: expect.any(String) });
        fixture.claim.mockRejectedValueOnce(new TypeError("Synthetic claim store failure"));
        expect((await redeem(accepted.measurementReceipt, headers)).status).toBe(409);
        expect(fixture.claim).toHaveBeenCalledOnce();
        expect(await (await post(form, headers)).json()).toEqual({ acknowledged: true });
        expect(fixture.receiver).toHaveBeenCalledOnce();
    });

    it("invalidates outstanding receipts when the browser Lead switch is turned off", async () => {
        setup();
        const headers = browser();
        const first = await (await post({ ...answers(), goal: "restructure" }, headers)).json();
        expect(first.measurementReceipt).toEqual(expect.any(String));
        vi.stubEnv("META_CONTACT_SDK_ENABLED", "false");
        expect((await redeem(first.measurementReceipt, headers)).status).toBe(409);
        expect(await (await post({ ...answers(), goal: "restructure", email: "other@example.test" }, headers)).json()).toEqual({ acknowledged: true });
        expect(fixture.claim).not.toHaveBeenCalled();
    });

    it("keeps production closed without an explicit release approval", async () => {
        setup();
        const { getMetaContactLeadConfig } = await import("@/lib/analytics/meta-config");
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("META_PIXEL_ID", "1320632069943065");
        expect(getMetaContactLeadConfig()).toBeNull();
        vi.stubEnv("META_CONTACT_SDK_RELEASE_APPROVED", "true");
        expect(getMetaContactLeadConfig()?.meta.approvedPageKeys).toEqual(["/en/contact", "/es/contact"]);
        vi.stubEnv("META_PIXEL_ID", "1234");
        expect(getMetaContactLeadConfig()).toBeNull();
    });
});
