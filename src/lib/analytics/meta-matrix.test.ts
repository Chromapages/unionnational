// @vitest-environment-options {"url":"https://example.test/"}
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as application } from "@/app/api/submit-application/route";
import { POST as restaurant } from "@/app/api/submit-restaurant-application/route";
import { POST as survey } from "@/app/api/survey/route";
import { POST as estimator } from "@/app/api/ghl-intake/route";
import { POST as intake } from "@/app/api/ghl/intake/route";
import { POST as contact } from "@/app/api/contact/route";
import { submitContactForm } from "@/app/[locale]/contact/actions";
import { getMetaClientConfig } from "./meta-config";
import { getMetaLeadGrant, setMetaConsent } from "./meta-consent";
import { META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER, META_LEAD_GRANT_HEADER } from "./meta-lead-grant";
import { beginPublicLead, fetchPublicLead, registerPublicForms } from "./meta-public-lead";

const { deliver, currentHeaders } = vi.hoisted(() => ({ deliver: vi.fn(), currentHeaders: vi.fn() }));
vi.mock("next/headers", () => ({ headers: currentHeaders }));
vi.mock("@/lib/security/lead-ingress", () => ({
    checkLeadIngress: async () => ({ ok: true }), checkLeadContact: async () => ({ ok: true }),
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
        META_PUBLIC_FORM_LEADS_ENABLED: "true",
    })) vi.stubEnv(key, value);
    registerPublicForms(getMetaClientConfig());
    vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(function (this: HTMLImageElement, src) {
        expect(this.referrerPolicy).toBe("no-referrer");
        images.push(new URL(src));
    });
    vi.stubGlobal("fetch", async (endpoint: keyof typeof routes, init: RequestInit) =>
        String(endpoint) === "https://example.test/" ? deliver(init) : routes[endpoint](new Request(origin + endpoint, { ...init, headers: headers(init.headers) })));
    currentHeaders.mockImplementation(() => headers());
});

afterEach(() => {
    registerPublicForms(null);
    document.body.replaceChildren();
    images.length = 0;
    window.history.replaceState({}, "", "/");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

// Exercise the actual endpoint and consent gates with the in-memory delivery ledger.
// Noncanonical Contact uses the image fallback. Canonical SDK receipts have their own suite.
it.each(cases)("$path ($kind) only emits for newly accepted consented requests", async ({ path, locale, kind }) => {
    window.history.replaceState({}, "", path + "?private=query#fragment");

    const submit = async (submissionId: string, marker: string = submissionId) => {
        const person = { firstName: "Synthetic", lastName: "Example", email: marker + "@example.test", phone: "2025550100" };
        if (kind === "contact" || kind === "action") {
            const form = { ...person, locale, submissionId, privacy: "true", clientType: "business",
                goal: kind === "contact" ? "tax-reduction" : "industry-inquiry" };
            const lead = beginPublicLead();
            if (kind === "action") {
                const data = new FormData();
                for (const [name, value] of Object.entries(form)) data.set(name, value);
                data.set("industry", path.split("/").at(-1)!);
                if (lead) data.set(META_FORM_GRANT_HEADER, lead.grant);
                const result = await submitContactForm(null, data);
                if (result.status === "success" && result.newlyAccepted) lead?.accepted(result.formPixel ?? null);
                return result.status === "success";
            }
            const h = headers();
            const grant = getMetaLeadGrant();
            if (grant) h.set(META_LEAD_GRANT_HEADER, grant);
            if (lead) h.set(META_FORM_GRANT_HEADER, lead.grant);
            const response = await contact(new Request(origin + "/api/contact", { method: "POST", headers: h, body: JSON.stringify(form) }));
            const result = await response.json();
            expect(result.measurementReceipt).toBeUndefined();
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
                meta: { locale, submission_id: submissionId, source_page: path, book_slug: path.split("/books/")[1] },
            } : { ...person, locale, submissionId, companyName: "Fixture", revenue: "UNDER_100K" };
        const response = await fetchPublicLead(endpoint, { method: "POST", body: JSON.stringify(body) });
        return (await response.json()).success;
    };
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
