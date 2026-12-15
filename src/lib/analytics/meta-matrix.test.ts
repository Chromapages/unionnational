// @vitest-environment-options {"url":"https://example.test/"}
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as application } from "@/app/api/submit-application/route";
import { POST as restaurant } from "@/app/api/submit-restaurant-application/route";
import { POST as survey } from "@/app/api/survey/route";
import { POST as estimator } from "@/app/api/ghl-intake/route";
import { POST as intake } from "@/app/api/ghl/intake/route";
import { POST as contact } from "@/app/api/contact/route";
import { POST as claim } from "@/app/api/analytics/meta/lead/claim/route";
import { independentAttempt } from "./server/independent-lead";
import { submitContactForm } from "@/app/[locale]/contact/actions";
import { getMetaClientConfig } from "./meta-config";
import { getMetaLeadGrant, setMetaConsent } from "./meta-consent";
import { META_ATTEMPT_HEADER, META_PATH_HEADER, META_FORM_COOKIE, META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER, META_LEAD_GRANT_HEADER } from "./meta-lead-grant";
import { beginPublicLead, fetchPublicLead, registerPublicForms } from "./meta-public-lead";

const { deliver, currentHeaders, permits } = vi.hoisted(() => ({
    deliver: vi.fn(), currentHeaders: vi.fn(), permits: new Map<string, string>(),
}));
vi.mock("@upstash/redis", () => ({
    Redis: class {
        async set(key: string, value: string) {
            if (permits.has(key)) return null;
            permits.set(key, value);
            return "OK";
        }
        async getdel(key: string) {
            const value = permits.get(key);
            permits.delete(key);
            return value ?? null;
        }
    },
}));
vi.mock("@/lib/security/rate-limiter", async importOriginal => ({
    ...await importOriginal<typeof import("@/lib/security/rate-limiter")>(),
    checkRateLimit: async () => ({ success: true }),
}));
vi.mock("next/headers", () => ({ headers: currentHeaders }));
vi.mock("@/lib/security/lead-ingress", () => ({
    checkLeadIngress: async () => ({ ok: true }), checkLeadContact: async () => ({ ok: true }),
    leadRequesterKey: () => "fixture",
}));
vi.mock("@/lib/config/env", () => ({ getEnv: (key: string) => key.startsWith("UPSTASH") ? undefined : "https://example.test" }));
vi.mock("@/sanity/lib/client", () => ({ client: { fetch: async () => ({ serviceLane: "tax-planning" }) } }));


const routes = {
    "/api/submit-application": application, "/api/submit-restaurant-application": restaurant,
    "/api/survey": survey, "/api/ghl-intake": estimator, "/api/ghl/intake": intake,
};
const localized = [
    ["contact", "contact"], ["industries/restaurants", "action"], ["industries/construction", "action"],
    ["construction/apply", "/api/submit-application"], ["restaurants/apply", "/api/submit-restaurant-application"],
    ["health-check", "/api/survey"], ["proactive-cfo-assessment", "/api/survey"],
    ["tax-savings-analysis/real-estate", "TAX_SAVINGS_ANALYSIS"],
    ["tax-savings-analysis/hospitality", "TAX_SAVINGS_ANALYSIS"],
    ["tax-savings-analysis/contractors", "TAX_SAVINGS_ANALYSIS"],
    ["construction/profitability-assessment", "CONSTRUCTION_PROFITABILITY_ASSESSMENT"],
    ["construction-profitability-assessment", "CONSTRUCTION_ASSESSMENT"],
    ["restaurants/profit-leak-assessment", "RESTAURANT_PROFIT_LEAK_ASSESSMENT"],
    ["construction/profit-blueprint", "BLUEPRINT_MORE_INFO"],
    ["construction/profit-blueprint", "CONSTRUCTION_PROFIT_LEAK_CHECKLIST"],
    ["intake", "STRATEGY_INTAKE"],
    ["books/the-3m-s-to-freedom", "BOOK_DOWNLOAD"], ["books/the-proactive-cfo-solution", "BOOK_DOWNLOAD"],
    ["books/the-restaurant-profit-blueprint", "BOOK_DOWNLOAD"], ["books/the-s-corp-playbook", "BOOK_DOWNLOAD"],
    ["books/why-the-rich-dont-pay-taxes", "BOOK_DOWNLOAD"],
];
const cases = ["en", "es"].flatMap(locale => localized.map(([slug, kind]) => ({ path: "/" + locale + "/" + slug, locale, kind })));
cases.push({ path: "/scorp-estimator", locale: "en", kind: "/api/ghl-intake" });
const events: Record<string, string> = {
    BOOK_DOWNLOAD: "BOOK_DOWNLOAD_SUBMITTED",
    TAX_SAVINGS_ANALYSIS: "TAX_ANALYSIS_SUBMITTED",
    CONSTRUCTION_ASSESSMENT: "CONSTRUCTION_ASSESSMENT_SUBMITTED",
    CONSTRUCTION_PROFITABILITY_ASSESSMENT: "CONSTRUCTION_ASSESSMENT_SUBMITTED",
    RESTAURANT_PROFIT_LEAK_ASSESSMENT: "RESTAURANT_PROFIT_LEAK_ASSESSMENT_SUBMITTED",
    CONSTRUCTION_PROFIT_LEAK_CHECKLIST: "CONSTRUCTION_CHECKLIST_SUBMITTED",
    BLUEPRINT_MORE_INFO: "BLUEPRINT_MORE_INFO_REQUEST",
    STRATEGY_INTAKE: "GENERAL_INQUIRY_SUBMITTED",
};
const answers: Record<string, object> = {
    CONSTRUCTION_ASSESSMENT: { job_costing: "Yes, fully automated", cash_flow: "Weekly / Real-time",
        estimating: "Highly accurate / Data-driven", reviews: "Monthly / Proactive" },
    CONSTRUCTION_PROFITABILITY_ASSESSMENT: { trade_type: "Other", biggest_challenge: "Cash Flow",
        job_costing_knows_profit: "Yes", cash_flow_forecast: "Yes", operational_change_orders: "Yes",
        estimating_current_data: "Yes", cash_flow_payroll_stress: "No", operational_sub_accountability: "Yes" },
    RESTAURANT_PROFIT_LEAK_ASSESSMENT: { prime_cost: "Never", food_cost: "Guesswork", labor_burden: "Over 35%",
        menu_pricing: "Never", financial_rhythm: "Never", cash_flow: "Blind", tax_compliance: "No" },
};
const pixelId = "1320632069943065";
const images: URL[] = [];
const origin = window.location.origin;
function headers(extra?: HeadersInit) {
    const h = new Headers(extra);
    h.set("origin", origin);
    h.set("cookie", document.cookie);
    h.set("sec-fetch-site", "same-origin");
    h.set("content-type", "application/json");
    return h;
}

beforeEach(() => {
    for (const [key, value] of Object.entries({
        META_TRACKING_ENABLED: "true", META_PRIVACY_APPROVED: "true", META_PROVIDER_SETTINGS_CONFIRMED: "true",
        META_PIXEL_ID: pixelId, META_APPROVED_ORIGIN: origin, META_APPROVED_PAGE_KEYS: "/en/contact,/es/contact",
        META_CONTACT_SDK_ENABLED: "true", META_CONTACT_SDK_SIGNING_KEY: "1".repeat(64),
        UPSTASH_REDIS_REST_URL: "https://example.test", UPSTASH_REDIS_REST_TOKEN: "fixture",
        META_PUBLIC_FORM_LEADS_ENABLED: "true", META_INDEPENDENT_LEADS: "off",
    })) vi.stubEnv(key, value);
    registerPublicForms(getMetaClientConfig());
    vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(function (this: HTMLImageElement, src) {
        expect(this.referrerPolicy).toBe("no-referrer");
        images.push(new URL(src));
    });
    vi.stubGlobal("fetch", async (endpoint: string, init: RequestInit) => {
        if (String(endpoint) === "https://example.test/") return deliver(init);
        const request = new Request(new URL(endpoint, origin).href, { ...init, headers: headers(init.headers) });
        if (request.url === origin + "/api/analytics/meta/lead/claim") return claim(request);
        return routes[endpoint as keyof typeof routes](request);
    });
    currentHeaders.mockImplementation(() => headers());
});

afterEach(() => {
    vi.useRealTimers();
    permits.clear();
    registerPublicForms(null);
    document.body.replaceChildren();
    images.length = 0;
    window.history.replaceState({}, "", "/");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

function submitFor({ path, locale, kind }: typeof cases[number]) {
    return async (submissionId: string, marker: string = submissionId) => {
        const person = { firstName: "Synthetic", lastName: "Example", email: marker ? marker + "@example.test" : "invalid", phone: "2025550100" };
        if (kind === "contact" || kind === "action") {
            const form = { ...person, locale, submissionId, privacy: "true", clientType: "business",
                goal: kind === "contact" ? "tax-reduction" : "industry-inquiry" };
            const grant = kind === "contact" ? getMetaLeadGrant() : null;
            const lead = beginPublicLead(grant ?? undefined);
            if (kind === "action") {
                const data = new FormData();
                for (const [name, value] of Object.entries(form)) data.set(name, value);
                data.set("industry", path.split("/").at(-1)!);
                if (lead) data.set(META_FORM_GRANT_HEADER, lead.grant);
                for (const [name, value] of Object.entries(lead?.claim?.headers ?? {})) data.set(name, value);
                const result = await submitContactForm(null, data);
                if (result.status === "success" && lead?.claim) expect(result.formPixel).toBeUndefined();
                if (result.status === "success" && result.newlyAccepted) lead?.accepted(result.formPixel ?? null);
                return result.status === "success";
            }
            const h = headers(lead?.claim?.headers);
            if (grant) h.set(META_LEAD_GRANT_HEADER, grant);
            if (lead) h.set(META_FORM_GRANT_HEADER, lead.grant);
            currentHeaders.mockReturnValueOnce(h);
            const response = await contact(new Request(origin + "/api/contact", { method: "POST", headers: h, body: JSON.stringify(form) }));
            const result = await response.json();
            expect(result.measurementReceipt).toBeUndefined();
            if (lead?.claim) expect(response.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
            if (result.acknowledged) lead?.accepted(response.headers.get(META_FORM_PIXEL_HEADER));
            return result.acknowledged;
        }
        const endpoint = kind.startsWith("/") ? kind as keyof typeof routes : "/api/ghl/intake";
        const body = endpoint === "/api/ghl-intake" ? { contact: person, meta: { submissionId } }
            : endpoint === "/api/survey" ? { ...person, locale, submission_id: submissionId,
                ...(path.endsWith("/health-check") ? { answers: { 1: 15, 2: 20, 3: 15, 4: 15, 5: 12, 6: 12, 7: 11 } }
                    : { lead_magnet_type: "PROACTIVE_CFO_ASSESSMENT", answers: ["under50k", "scorp", "no", "never", "no"]
                        .map((answer, index) => ({ questionId: index + 1, answer })) }) }
            : endpoint === "/api/ghl/intake" ? {
                    event_type: events[kind], contact: { first_name: person.firstName, email: person.email },
                business: { annual_revenue_band: "UNDER_100K", revenue_range_label: "Under $100K", employee_count_band: "50+" },
                intent: { lead_magnet_type: kind }, answers: answers[kind],
                meta: { locale, submission_id: submissionId, source_page: kind === "TAX_SAVINGS_ANALYSIS" ? path.slice(3) : path,
                    book_slug: path.split("/books/")[1] },
            } : { ...person, locale, submissionId, companyName: "Fixture", revenue: "UNDER_100K" };
        const response = await fetchPublicLead(endpoint, { method: "POST", body: JSON.stringify(body) });
        if (process.env.META_INDEPENDENT_LEADS === "all") expect(response.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
        return (await response.json()).success;
    };
}

// Exercise the actual endpoint and consent gates with the in-memory delivery ledger.
// Noncanonical Contact uses the image fallback. Canonical SDK receipts have their own suite.
it.each(cases)("$path ($kind) only emits for newly accepted consented requests", async entry => {
    window.history.replaceState({}, "", entry.path + "?private=query#fragment");
    const submit = submitFor(entry);
    deliver.mockReset().mockImplementation(async () => Response.json({ success: true }));
    expect(setMetaConsent(false)).toBe("saved");
    const denied = crypto.randomUUID();
    expect(await submit(denied)).toBe(true);
    expect(images).toHaveLength(0);
    expect(setMetaConsent(true, true, false, true)).toBe("saved");
    expect(await submit(denied)).toBe(true);
    deliver.mockResolvedValueOnce(new Response(null, { status: 503 }));
    const uncertain = crypto.randomUUID();
    expect(await submit(uncertain)).toBe(false);
    expect(await submit(uncertain)).toBe(false);
    expect(deliver).toHaveBeenCalledTimes(2);
    expect(images).toHaveLength(0);
    const id = crypto.randomUUID();
    expect(await submit(id)).toBe(true);
    expect(images).toHaveLength(1);
    expect(await submit(id)).toBe(true);
    expect(await submit(crypto.randomUUID(), id)).toBe(true);
    expect(images).toHaveLength(1);
    expect(await submit(crypto.randomUUID())).toBe(true);
    expect(deliver).toHaveBeenCalledTimes(4);
    for (const reply of [new Response(null, { status: 202 }), new Response("OK"), Response.json({}),
        Response.json({ success: true, status: "pending" }), Response.json({ accepted: "false" })]) {
        deliver.mockResolvedValueOnce(reply);
        const unconfirmed = crypto.randomUUID();
        expect(await submit(unconfirmed)).toBe(true);
        expect(await submit(unconfirmed)).toBe(true);
        expect(images).toHaveLength(2);
    }
    expect(deliver).toHaveBeenCalledTimes(9);
    expect(images).toHaveLength(2);
    for (const url of images) {
        expect(url.origin + url.pathname).toBe("https://www.facebook.com/tr");
        expect([...url.searchParams]).toEqual([
            ["id", pixelId], ["ev", "Lead"], ["dl", origin + "/"], ["ts", expect.stringMatching(/^\d+$/)], ["noscript", "1"],
        ]);
    }
});

it.each(cases)("$path ($kind) authorizes once before the receiver replies", async entry => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.stubEnv("META_INDEPENDENT_LEADS", "all");
    registerPublicForms(getMetaClientConfig());
    window.history.replaceState({}, "", entry.path);
    const submit = submitFor(entry);
    deliver.mockReset().mockImplementation(async () => Response.json({ success: true }));
    expect(setMetaConsent(false)).toBe("saved");
    const denied = crypto.randomUUID();
    expect(await submit(denied)).toBe(true);
    expect(setMetaConsent(true, true, false, true)).toBe("saved");
    expect(await submit(denied)).toBe(true);
    expect(await submit(crypto.randomUUID(), "")).toBeFalsy();
    await vi.advanceTimersByTimeAsync(8_000);
    expect(images).toHaveLength(0);
    expect(deliver).toHaveBeenCalledTimes(1);

    const id = crypto.randomUUID();
    let release!: (reply: Response) => void;
    const pending = new Promise<Response>(resolve => { release = resolve; });
    deliver.mockReturnValueOnce(pending);
    const submission = submit(id);
    try {
        await vi.waitFor(() => expect(deliver).toHaveBeenCalledTimes(2));
        await vi.advanceTimersByTimeAsync(1_000);
        expect(images).toHaveLength(1);
        expect(images[0].searchParams.get("dl")).toBe(origin + "/");
        expect(images[0].searchParams.get("ev")).toBe("Lead");
    } finally {
        release(Response.json({ accepted: true }));
        expect(await submission).toBe(true);
    }
    expect(await submit(id)).toBe(true);
    expect(await submit(crypto.randomUUID(), id)).toBe(true);
    await vi.advanceTimersByTimeAsync(8_000);
    expect(images).toHaveLength(1);
    expect(deliver).toHaveBeenCalledTimes(2);

    deliver.mockResolvedValueOnce(new Response(null, { status: 200 }))
        .mockResolvedValueOnce(new Response(null, { status: 503 }))
        .mockRejectedValueOnce(new DOMException("Fixture", "TimeoutError"));
    for (const [index, succeeded] of [true, false, false].entries()) {
        const result = await submit(crypto.randomUUID());
        expect(Boolean(result)).toBe(succeeded);
        await vi.advanceTimersByTimeAsync(8_000);
        expect(images).toHaveLength(index + 2);
    }
    expect(deliver).toHaveBeenCalledTimes(5);
    for (const [init] of deliver.mock.calls) {
        expect(JSON.stringify(init)).not.toMatch(/x-unt-meta/i);
    }
});

const heldKinds = new Set([
    "/api/submit-application", "/api/submit-restaurant-application", "/api/survey",
    "CONSTRUCTION_PROFITABILITY_ASSESSMENT", "BLUEPRINT_MORE_INFO", "CONSTRUCTION_PROFIT_LEAK_CHECKLIST",
]);
const candidates = cases.filter(c => c.kind !== "contact" && !heldKinds.has(c.kind));

it.each(cases)("stages $path ($kind) without switching held forms off receipts", async entry => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.stubEnv("META_INDEPENDENT_LEADS", "selected");
    vi.stubEnv("META_INDEPENDENT_PATHS", candidates.map(c => c.path).join(","));
    const config = getMetaClientConfig();
    expect(config?.independentPaths).toHaveLength(27);
    registerPublicForms(config);
    window.history.replaceState({}, "", entry.path);
    const submit = submitFor(entry);
    deliver.mockReset().mockImplementation(async () => new Response("OK"));
    expect(setMetaConsent(true, true, false, true)).toBe("saved");
    const id = crypto.randomUUID();
    expect(await submit(id)).toBe(true);
    await vi.advanceTimersByTimeAsync(8_000);
    const held = heldKinds.has(entry.kind);
    expect(images).toHaveLength(held ? 0 : 1);
    expect(await submit(id)).toBe(true);
    await vi.advanceTimersByTimeAsync(8_000);
    expect(images).toHaveLength(held ? 0 : 1);
    expect(deliver).toHaveBeenCalledTimes(1);
    deliver.mockResolvedValueOnce(Response.json({ success: true }));
    expect(await submit(crypto.randomUUID())).toBe(true);
    await vi.advanceTimersByTimeAsync(8_000);
    expect(images).toHaveLength(held ? 1 : 2);
});

it.each(["", "/en/intake,", "/en/intake,/en/intake", "/en/intake,/es/private-intake",
    "/en/intake?x=1", "*", ...cases.filter(c => heldKinds.has(c.kind)).map(c => c.path)])(
    "keeps only the Contact pilot for an invalid selection %s", paths => {
        vi.stubEnv("META_INDEPENDENT_LEADS", "selected");
        vi.stubEnv("META_INDEPENDENT_PATHS", paths);
        expect(getMetaClientConfig()?.independentLeads).toBe("contact");
        expect(getMetaClientConfig()?.independentPaths).toBeUndefined();
    },
);

it("checks exact language and current selection on the server before granting and claiming", async () => {
    vi.stubEnv("META_INDEPENDENT_LEADS", "selected");
    vi.stubEnv("META_INDEPENDENT_PATHS", "/es/intake");
    for (const path of ["/en/intake", "/es/intake"]) {
        const attempt = crypto.randomUUID();
        const grant = crypto.randomUUID() + "." + (Date.now() + 90_000);
        const h = headers({ [META_FORM_GRANT_HEADER]: grant, [META_ATTEMPT_HEADER]: attempt, [META_PATH_HEADER]: path });
        h.set("cookie", META_FORM_COOKIE + "=" + grant);
        const req = new Request(origin + "/api/ghl/intake", { method: "POST", headers: h });
        await independentAttempt(req, path)?.("synthetic-reservation");
        expect(permits.size).toBe(path === "/es/intake" ? 1 : 0);
        if (path === "/es/intake") vi.stubEnv("META_INDEPENDENT_PATHS", "/en/intake");
        const result = await claim(new Request(origin + "/api/analytics/meta/lead/claim", {
            method: "POST", headers: h, body: JSON.stringify({ attempt, path }),
        }));
        expect(result.status).toBe(403);
    }
});

it.each(["off", "contact", "bad path", "private", "withdrawn", "expired", "altered", "rollback", "other origin"])(
    "withholds independent permission on %s", async scenario => {
        const path = scenario === "private" ? "/en/private-intake" : "/en/health-check";
        const attempt = crypto.randomUUID();
        vi.stubEnv("META_INDEPENDENT_LEADS", ["off", "contact"].includes(scenario) ? scenario : "all");
        const grant = crypto.randomUUID() + "." + (Date.now() + 90_000);
        const h = headers({ [META_FORM_GRANT_HEADER]: grant, [META_ATTEMPT_HEADER]: attempt, [META_PATH_HEADER]: path });
        h.set("cookie", META_FORM_COOKIE + "=" + grant);
        const submit = new Request(origin + "/api/survey", { method: "POST", headers: h });
        const authorize = independentAttempt(submit, scenario === "bad path" ? "/es/health-check" : path);
        await authorize?.("synthetic-reservation");
        if (["off", "contact", "bad path", "private"].includes(scenario)) {
            expect(permits.size).toBe(0);
            return;
        }
        expect(permits.size).toBe(1);
        const [[key, value]] = [...permits];
        for (const raw of [grant, path, attempt, "synthetic-reservation"]) expect(key + value).not.toContain(raw);
        if (scenario === "withdrawn") h.delete("cookie");
        if (scenario === "other origin") h.set("origin", "https://other.example.test");
        if (scenario === "expired") vi.useFakeTimers().setSystemTime(Date.now() + 46_000);
        if (scenario === "altered") permits.set(key, value + "invalid");
        if (scenario === "rollback") vi.stubEnv("META_INDEPENDENT_LEADS", "off");
        const response = await claim(new Request(origin + "/api/analytics/meta/lead/claim", {
            method: "POST", headers: h, body: JSON.stringify({ attempt, path }),
        }));
        expect(response.status).toBe(403);
    },
);

it.each(["en", "es"])("allows one independent SDK claim on canonical %s Contact", async locale => {
    vi.stubEnv("META_INDEPENDENT_LEADS", "contact");
    const path = "/" + locale + "/contact";
    window.history.replaceState({}, "", path);
    expect(setMetaConsent(true, true)).toBe("saved");
    const attempt = crypto.randomUUID();
    const grant = getMetaLeadGrant()!;
    const h = headers({ referer: origin + path, [META_LEAD_GRANT_HEADER]: grant });
    const claimOnce = () => claim(new Request(origin + "/api/analytics/meta/lead/claim", {
        method: "POST", headers: h, body: JSON.stringify({ attempt, path }),
    }));
    const submissionHeaders = new Headers(h);
    submissionHeaders.set(META_ATTEMPT_HEADER, attempt);
    submissionHeaders.set(META_PATH_HEADER, path);
    currentHeaders.mockReturnValueOnce(submissionHeaders);
    deliver.mockReset().mockResolvedValueOnce(new Response(null, { status: 200 }));
    const response = await contact(new Request(origin + "/api/contact", {
        method: "POST", headers: submissionHeaders,
        body: JSON.stringify({ firstName: "Synthetic", lastName: "Example", email: crypto.randomUUID() + "@example.test",
            locale, submissionId: crypto.randomUUID(), privacy: "true", clientType: "business", goal: "partnership" }),
    }));
    expect(await response.json()).toEqual({ acknowledged: true });
    expect(response.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
    const claims = await Promise.all([claimOnce(), claimOnce()]);
    const successful = claims.filter(result => result.status === 200);
    expect(successful).toHaveLength(1);
    expect(await successful[0].json()).toEqual({ eventId: expect.any(String) });
    expect(successful[0].headers.get("cache-control")).toContain("no-store");
    expect(deliver).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(deliver.mock.calls)).not.toContain(attempt);
    expect(JSON.stringify(deliver.mock.calls)).not.toContain(grant);
});

it.each(["en", "es"])("issues one canonical %s Contact receipt without an image fallback", async locale => {
    const path = "/" + locale + "/contact";
    window.history.replaceState({}, "", path);
    expect(setMetaConsent(true, true, false, true)).toBe("saved");
    const h = headers({ referer: origin + path });
    h.set(META_LEAD_GRANT_HEADER, getMetaLeadGrant()!);
    const body = JSON.stringify({ firstName: "Synthetic", lastName: "Example", email: crypto.randomUUID() + "@example.test",
        phone: "2025550100", locale, submissionId: crypto.randomUUID(), privacy: "true", clientType: "business", goal: "tax-reduction" });
    deliver.mockReset().mockImplementation(async () => Response.json({ success: true }));
    const submit = () => contact(new Request(origin + "/api/contact", { method: "POST", headers: h, body }));
    const response = await submit();
    expect(response.headers.has(META_FORM_PIXEL_HEADER)).toBe(false);
    const { measurementReceipt } = await response.json();
    expect(measurementReceipt).toEqual(expect.any(String));
    expect((await (await submit()).json()).measurementReceipt).toBeUndefined();
    expect(deliver).toHaveBeenCalledTimes(1);
});

it("requires an active new grant and never replays after withdrawal, history or remount", () => {
    window.history.replaceState({}, "", "/es/health-check");
    expect(setMetaConsent(true, true)).toBe("saved");
    expect(beginPublicLead()).toBeUndefined();
    expect(setMetaConsent(true, true, false, true)).toBe("saved");
    const pending = beginPublicLead()!;
    expect(setMetaConsent(false)).toBe("saved");
    pending.accepted(pixelId);
    expect(setMetaConsent(true, true, false, true)).toBe("saved");
    pending.accepted(pixelId);
    expect(images).toHaveLength(0);
    const fresh = beginPublicLead()!;
    fresh.accepted(pixelId);
    window.history.pushState({}, "", "/es/book");
    window.history.replaceState({}, "", "/es/health-check");
    fresh.accepted(pixelId);
    registerPublicForms(null);
    registerPublicForms(getMetaClientConfig());
    fresh.accepted(pixelId);
    expect(images).toHaveLength(1);
});
