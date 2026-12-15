import type { MetaClientConfig } from "./meta-config";
import { isMetaContactPath } from "./meta-page-policy";

// Candidates only. A new route must not automatically enter a staged rollout.
const selectable = new Set([
    "industries/construction", "industries/restaurants", "construction-profitability-assessment",
    "restaurants/profit-leak-assessment", "intake",
    "tax-savings-analysis/real-estate", "tax-savings-analysis/hospitality", "tax-savings-analysis/contractors",
    "books/the-3m-s-to-freedom", "books/the-proactive-cfo-solution", "books/the-restaurant-profit-blueprint",
    "books/the-s-corp-playbook", "books/why-the-rich-dont-pay-taxes",
]);

const publicForms = new Set([
    ...selectable, "contact", "construction/apply", "restaurants/apply",
    "construction/profit-blueprint", "construction/profitability-assessment",
    "health-check", "proactive-cfo-assessment",
]);

export function isSelectableLeadPage(path: string) {
    return path === "/scorp-estimator" ||
        ((path.startsWith("/en/") || path.startsWith("/es/")) && selectable.has(path.slice(4)));
}

export function usesIndependentLead(config: MetaClientConfig, path: string) {
    if (!config.independentLeads || !isPublicLeadPage(path)) return false;
    if (isMetaContactPath(path) || config.independentLeads === "all") return true;
    return config.independentLeads === "selected" && config.publicFormLeads === true &&
        isSelectableLeadPage(path) && config.independentPaths?.includes(path) === true;
}

export function isPublicLeadPage(path: string) {
    return path === "/scorp-estimator" ||
        ((path.startsWith("/en/") || path.startsWith("/es/")) && publicForms.has(path.slice(4)));
}
