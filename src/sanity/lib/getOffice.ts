import { resolveOffice } from "@/lib/office";
import { sanityFetch } from "./live";
import { CONTACT_SETTINGS_QUERY, SITE_SETTINGS_QUERY } from "./queries";

export async function getOffice(locale: "en" | "es") {
    const [{ data: site }, { data: contact }] = await Promise.all([
        sanityFetch({ query: SITE_SETTINGS_QUERY, params: { locale } }).catch(() => ({ data: null })),
        sanityFetch({ query: CONTACT_SETTINGS_QUERY, params: { locale } }).catch(() => ({ data: null })),
    ]);
    return resolveOffice(locale, site, contact);
}
