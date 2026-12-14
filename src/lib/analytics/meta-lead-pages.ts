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
