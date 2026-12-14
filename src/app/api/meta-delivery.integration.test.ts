import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { META_FORM_COOKIE, META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER } from "@/lib/analytics/meta-lead-grant";
import { POST as construction } from "./submit-application/route";
import { POST as restaurant } from "./submit-restaurant-application/route";
import { POST as survey } from "./survey/route";
import { POST as intake } from "./ghl/intake/route";
import { POST as estimator } from "./ghl-intake/route";

// Use the real local ledger, API guards and consent checks with a fictional receiver.
const quota = vi.hoisted(() => ({ limited: false }));
vi.mock("@/lib/config/env", () => ({
    getEnv: (key: string) => key.startsWith("GHL_") ? "https://crm.example.test/inbound" : undefined,
}));
vi.mock("@/lib/security/rate-limiter", () => ({
    checkRateLimit: async () => ({ success: !quota.limited, resetTime: Date.now() + 60000 }),
    contactRateLimitKey: () => "fixture",
}));
vi.mock("@/sanity/lib/client", () => ({ client: { fetch: vi.fn() } }));
const origin = "https://example.test";
const pixel = "1320632069943065";
const receiver = vi.fn();
const contact = { firstName: "Test", lastName: "Visitor", email: "fixture@example.test", phone: "2025550100" };
const application = { ...contact, companyName: "Example", revenue: "1M_3M" };
beforeEach(() => {
    quota.limited = false;
    receiver.mockReset().mockImplementation(async () => Response.json({ success: true }));
    vi.stubGlobal("fetch", receiver);
    const settings = {
        META_TRACKING_ENABLED: "true", META_PRIVACY_APPROVED: "true", META_PROVIDER_SETTINGS_CONFIRMED: "true",
        META_PIXEL_ID: pixel, META_APPROVED_ORIGIN: origin, META_APPROVED_PAGE_KEYS: "/en/contact,/es/contact",
        META_CONTACT_SDK_ENABLED: "true", META_CONTACT_SDK_SIGNING_KEY: "1".repeat(64),
        UPSTASH_REDIS_REST_URL: origin, UPSTASH_REDIS_REST_TOKEN: "fixture", META_PUBLIC_FORM_LEADS_ENABLED: "true",
    };
    for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function request(body: unknown, consent = true) {
    const grant = crypto.randomUUID() + "." + (Date.now() + 60000);
    const headers = new Headers({ origin, "sec-fetch-site": "same-origin", "content-type": "application/json" });
    if (consent) {
        headers.set(META_FORM_GRANT_HEADER, grant);
        headers.set("cookie", META_FORM_COOKIE + "=" + grant);
    }
    return new Request(origin + "/api/fixture", { method: "POST", headers, body: JSON.stringify(body) });
}

for (const locale of ["en", "es"]) {
    const cases = [
        ["construction", construction, { ...application, locale, submissionId: crypto.randomUUID() }],
        ["restaurant", restaurant, { ...application, locale, submissionId: crypto.randomUUID() }],
        ["health", survey, { ...contact, locale, answers: { 1: 15, 2: 20, 3: 15, 4: 15, 5: 12, 6: 12, 7: 11 } }],
        ["CFO", survey, { ...contact, locale, lead_magnet_type: "PROACTIVE_CFO_ASSESSMENT",
            answers: ["under50k", "sole-prop", "no", "never", "no"].map((answer, i) => ({ questionId: i + 1, answer })) }],
        ["intake", intake, { event_type: "GENERAL_INQUIRY_SUBMITTED", contact: { first_name: "Test", email: contact.email },
            intent: { lead_magnet_type: "STRATEGY_INTAKE" }, meta: { locale, submission_id: crypto.randomUUID() } }],
    ] as const;
    for (const [name, post, body] of cases) {
        it(locale + " " + name + " acknowledges retries but authorizes only the first Lead", async () => {
            const first = await post(request(body));
            expect(first.status).toBe(200);
            expect(first.headers.get(META_FORM_PIXEL_HEADER)).toBe(pixel);
            expect(first.headers.has("X-Lead-Receipt")).toBe(false);
            expect(first.headers.get("Cache-Control")).toContain("no-store");
            const retry = await post(request(body));
            expect(await retry.json()).toMatchObject({ success: true });
            expect(retry.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
            expect(receiver).toHaveBeenCalledOnce();
            expect(JSON.stringify(receiver.mock.calls)).not.toContain(META_FORM_GRANT_HEADER);
        });
    }
}

it("never counts an estimator honeypot or a rejected request", async () => {
    const bot = await estimator(request({ contact, _hpt: "bot" }));
    expect(await bot.json()).toEqual({ success: true });
    expect(bot.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
    const invalid = await estimator(request({}));
    expect(invalid.status).toBe(400);
    expect(invalid.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
    quota.limited = true;
    const throttled = await estimator(request({ contact }));
    expect(throttled.status).toBe(429);
    expect(throttled.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
    expect(receiver).not.toHaveBeenCalled();
});

it("never retroactively counts a nonconsented delivery, even on a consented retry", async () => {
    const body = { contact: { ...contact, email: "decline@example.test" } };
    for (const consent of [false, true]) {
        const response = await estimator(request(body, consent));
        expect(await response.json()).toEqual({ success: true });
        expect(response.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
    }
    expect(receiver).toHaveBeenCalledOnce();
});

it("counts each distinct accepted estimate once", async () => {
    for (const firstName of ["One", "Two"]) {
        const body = { contact: { ...contact, firstName }, meta: { submissionId: crypto.randomUUID() } };
        expect((await estimator(request(body))).headers.get(META_FORM_PIXEL_HEADER)).toBe(pixel);
        expect((await estimator(request(body))).headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
    }
    expect(receiver).toHaveBeenCalledTimes(2);
});

it.each([
    ["decline", async () => Response.json({ success: false })],
    ["malformed", async () => new Response("{", { headers: { "content-type": "application/json" } })],
    ["unavailable", async () => new Response(null, { status: 503 })],
    ["timeout", async () => { throw new DOMException("deadline", "TimeoutError"); }],
] as const)("withholds authorization and does not replay after receiver %s", async (name, reply) => {
    receiver.mockImplementationOnce(reply);
    const body = { ...application, email: name + "@example.test" };
    for (let attempt = 0; attempt < 2; attempt++) {
        const response = await construction(request(body));
        expect(response.ok).toBe(false);
        expect(response.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
    }
    expect(receiver).toHaveBeenCalledOnce();
});
