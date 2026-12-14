import { getMetaFormGrant } from "./meta-consent";
import { META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER } from "./meta-lead-grant";
import { sendMetaImage } from "./meta-browser-events";
import type { MetaClientConfig } from "./meta-config";

// Only the public provider can opt a document in. Never infer consent or a
// pixel ID from a redirect, a form field, or the presence of another SDK.
let active: MetaClientConfig | null = null;
export function registerPublicForms(config: MetaClientConfig | null) {
    active = config?.publicFormLeads ? config : null;
    return () => { if (active === config) active = null; };
}

// A new CMS slug or funnel needs a privacy decision before it can report a Lead.
const publicForms = new Set([
    "contact", "industries/construction", "industries/restaurants",
    "construction/apply", "restaurants/apply", "construction/profit-blueprint",
    "construction/profitability-assessment", "construction-profitability-assessment",
    "restaurants/profit-leak-assessment", "health-check", "proactive-cfo-assessment", "intake",
    "tax-savings-analysis/real-estate", "tax-savings-analysis/hospitality", "tax-savings-analysis/contractors",
    "books/the-3m-s-to-freedom", "books/the-proactive-cfo-solution", "books/the-restaurant-profit-blueprint",
    "books/the-s-corp-playbook", "books/why-the-rich-dont-pay-taxes",
]);

export function isPublicLeadPage(path: string) {
    return path === "/scorp-estimator" ||
        ((path.startsWith("/en/") || path.startsWith("/es/")) && publicForms.has(path.slice(4)));
}

export function beginPublicLead() {
    const config = active;
    if (!config || window.location.origin !== config.origin || !isPublicLeadPage(window.location.pathname)) return;
    const path = window.location.pathname;
    const grant = getMetaFormGrant();
    if (!grant) return;
    let sent = false;
    return {
        grant,
        accepted(pixelId: string | null) {
            if (sent || config !== active || pixelId !== config.pixelId || window.location.origin !== config.origin ||
                window.location.pathname !== path || grant !== getMetaFormGrant()) return;
            sent = true;
            try {
                // Never disclose the assessment topic, query, fragment, form data or receipt.
                sendMetaImage(config.pixelId, config.origin + "/", { name: "Lead" });
            } catch { /* Tracking never changes the submission result. */ }
        },
    };
}

type LeadEndpoint = "/api/ghl/intake" | "/api/ghl-intake" | "/api/submit-application" |
    "/api/submit-restaurant-application" | "/api/survey" | "/api/scorp-estimator";

export async function fetchPublicLead(endpoint: LeadEndpoint, init: RequestInit): Promise<Response> {
    const lead = init.method?.toUpperCase() === "POST" ? beginPublicLead() : undefined;
    if (!lead) return fetch(endpoint, init);
    const headers = new Headers(init.headers);
    headers.set(META_FORM_GRANT_HEADER, lead.grant);
    const response = await fetch(endpoint, { ...init, headers, redirect: "error" });
    // Only the server's fresh delivery acknowledgement can set this header.
    // Dispatch before the caller navigates to the confirmation screen.
    const pixel = response.headers.get(META_FORM_PIXEL_HEADER);
    if (!pixel || !response.ok || response.redirected || init.signal?.aborted) return response;
    try {
        // Leave the caller's response intact. A calculation alone is not an inquiry.
        const result = await response.clone().json();
        if (result?.success === true && !init.signal?.aborted &&
            (endpoint !== "/api/scorp-estimator" || result.lead_captured === true)) {
            lead.accepted(pixel);
        }
    } catch { /* An unreadable acknowledgement cannot authorize measurement. */ }
    return response;
}
