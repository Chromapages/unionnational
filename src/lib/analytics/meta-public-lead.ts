import { isPublicLeadPage } from "./meta-lead-pages";
import { isMetaContactPath } from "./meta-page-policy";
import { beginIndependentClaim } from "./meta-independent-claim";
import { getMetaFormGrant, getMetaLeadGrant } from "./meta-consent";
import { META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER, META_LEAD_GRANT_HEADER } from "./meta-lead-grant";
import { sendMetaImage } from "./meta-browser-events";
import type { MetaClientConfig } from "./meta-config";

// Only the public provider can opt a document in. Never infer consent or a
// pixel ID from a redirect, a form field, or the presence of another SDK.
let active: MetaClientConfig | null = null;
export function registerPublicForms(config: MetaClientConfig | null) {
    active = config?.publicFormLeads ? config : null;
    return () => { if (active === config) active = null; };
}

export { isPublicLeadPage } from "./meta-lead-pages";

export function beginPublicLead(contactGrant?: string) {
    const config = active;
    if (!config || window.location.origin !== config.origin || !isPublicLeadPage(window.location.pathname)) return;
    const path = window.location.pathname;
    const grant = getMetaFormGrant();
    if (!grant) return;

    const contact = isMetaContactPath(path);
    const independent = config.independentLeads === "all" || (contact && config.independentLeads === "contact");
    const eligible = () => config === active && window.location.origin === config.origin &&
        window.location.pathname === path && grant === getMetaFormGrant() &&
        (!contactGrant || contactGrant === getMetaLeadGrant());
    let sent = false;
    const dispatch = (pixelId: string | null) => {
        if (sent || pixelId !== config.pixelId || !eligible()) return;
        sent = true;
        try {
            // Never disclose assessment topic, query, fragment, form data or receipt.
            sendMetaImage(pixelId, config.origin + "/", { name: "Lead" });
        } catch { /* Tracking never changes the submission result. */ }
    };

    const claim = independent && (!contact || (contactGrant && config.contactLeadEnabled))
        ? beginIndependentClaim(path, {
            [META_FORM_GRANT_HEADER]: grant,
            ...(contactGrant && { [META_LEAD_GRANT_HEADER]: contactGrant }),
        }, eligible, ({ pixelId }) => dispatch(pixelId ?? null))
        : undefined;
    return {
        grant, claim, independent,
        accepted(pixelId: string | null) {
            if (!independent) dispatch(pixelId);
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
    if (lead.claim) {
        for (const [key, value] of Object.entries(lead.claim.headers)) headers.set(key, value);
    }
    const response = await fetch(endpoint, { ...init, headers, redirect: "error" });
    if (lead.independent) {
        lead.claim?.observeStatus(response.status);
        return response;
    }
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
