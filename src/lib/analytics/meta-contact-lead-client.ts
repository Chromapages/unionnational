import { getMetaLeadGrant, subscribeMetaConsent } from "./meta-consent";
import { META_LEAD_GRANT_HEADER } from "./meta-lead-grant";
import { canTrackMetaContactLead, trackMetaContactLead } from "@/components/seo/MetaPixel";
import type { MetaClientConfig } from "./meta-config";

export async function reportMetaContactLead(receipt: unknown, grant: string | null, meta: MetaClientConfig | null, path: string) {
    if (!meta?.contactLeadEnabled || !grant || typeof receipt !== "string") return;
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
