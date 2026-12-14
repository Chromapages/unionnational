import { beginIndependentClaim } from "./meta-independent-claim";
import { getMetaFormGrant, getMetaLeadGrant, subscribeMetaConsent } from "./meta-consent";
import { META_LEAD_GRANT_HEADER } from "./meta-lead-grant";
import { canTrackMetaContactLead, trackMetaContactLead } from "@/components/seo/MetaPixel";
import type { MetaClientConfig } from "./meta-config";

export function beginContactClaim(meta: MetaClientConfig, path: string, grant: string) {
    if (!meta.independentLeads || !meta.contactLeadEnabled) return;
    const eligible = () => window.location.href === meta.origin + path && document.referrer === "" &&
        getMetaLeadGrant() === grant && !(meta.publicFormLeads && getMetaFormGrant());
    return beginIndependentClaim(path, { [META_LEAD_GRANT_HEADER]: grant }, eligible, ({ eventId }) => {
        if (typeof eventId === "string" && /^[a-f0-9-]{36}$/i.test(eventId)) {
            trackMetaContactLead(meta.pixelId, path, grant, eventId);
        }
    });
}

export async function reportMetaContactLead(receipt: unknown, grant: string | null, meta: MetaClientConfig | null, path: string) {
    if (!meta?.contactLeadEnabled || meta.independentLeads || !grant || typeof receipt !== "string") return;
    const eligible = () => canTrackMetaContactLead(meta.pixelId, path, grant) && getMetaLeadGrant() === grant;
    if (!eligible()) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    const timeout = window.setTimeout(abort, 3_000);
    const unsubscribe = subscribeMetaConsent(() => {
        if (!eligible()) abort();
    });
    window.addEventListener("pagehide", abort, { once: true });
    try {
        const response = await fetch("/api/analytics/meta/lead/claim", {
            method: "POST",
            redirect: "error",
            headers: { "Content-Type": "application/json", [META_LEAD_GRANT_HEADER]: grant },
            body: JSON.stringify({ receipt }),
            signal: controller.signal,
        });
        if (!response.ok) return;
        const { eventId } = await response.json();
        if (typeof eventId === "string" && !controller.signal.aborted && eligible()) {
            trackMetaContactLead(meta.pixelId, path, grant, eventId);
        }
    } catch {
        // The inquiry is already recorded. Analytics never changes the confirmation or retries.
    } finally {
        window.clearTimeout(timeout);
        unsubscribe();
        window.removeEventListener("pagehide", abort);
    }
}
