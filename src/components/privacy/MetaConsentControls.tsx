"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getMetaConsentStatus, getMetaLeadGrant, setMetaConsent, subscribeMetaConsent } from "@/lib/analytics/meta-consent";
import { getMetaLoadedPath, isolateMetaDocument } from "@/components/seo/MetaPixel";
import { useMetaConfig } from "@/components/seo/MetaReviewedBoundary";
import { Button } from "@/components/ui/Button";
import { isMetaContactPath } from "@/lib/analytics/meta-page-policy";

export function MetaConsentControls() {
    const config = useMetaConfig();
    return config ? <MetaConsentOptions contactLeadEnabled={config.contactLeadEnabled === true} /> : null;
}

function MetaConsentOptions({ contactLeadEnabled }: { contactLeadEnabled: boolean }) {
    const t = useTranslations("MetaConsent");
    const headingId = useId();
    const status = useSyncExternalStore(subscribeMetaConsent, getMetaConsentStatus, () => "undecided");
    const leadGrant = useSyncExternalStore(subscribeMetaConsent, getMetaLeadGrant, () => null);
    const [saveError, setSaveError] = useState<"unavailable" | "leadUnavailable" | null>(null);
    const active = status === "default" || status === "granted";
    const leadAlreadyAllowed = contactLeadEnabled && Boolean(leadGrant);
    const pageViewStatus = status === "default" ? "defaultEnabled" : status === "granted" ? "enabled" : "disabled";

    function choose(allowed: boolean) {
        const prior = getMetaConsentStatus();
        const result = setMetaConsent(allowed, contactLeadEnabled);
        setSaveError(result === "unsaved" ? "unavailable" : result === "lead-unsaved" ? "leadUnavailable" : null);
        const loadedPath = getMetaLoadedPath();
        if (allowed && prior !== "default" && prior !== "granted" && (result === "saved" || result === "lead-unsaved") &&
            loadedPath && !isMetaContactPath(loadedPath)) {
            isolateMetaDocument(window.location.href);
        }
    }

    return <section aria-labelledby={headingId} className="mt-5 border-t border-slate-200 pt-4">
        <h3 id={headingId} className="font-heading font-bold">{t("heading")}</h3>
        <p className="mt-2 text-sm leading-relaxed">{t("description")} <Link href="/legal/privacy-policy" className="underline">{t("privacyPolicy")}</Link></p>
        {contactLeadEnabled && <p className="mt-2 text-sm leading-relaxed">{t("leadDescription")}</p>}
        {saveError || status === "unavailable" ? <p role="alert" className="mt-2 text-sm font-semibold">{t(saveError ?? "unavailable")}</p>
            : <p role="status" className="mt-2 text-sm font-semibold">
                {t(pageViewStatus)} {contactLeadEnabled && active && t(leadGrant ? "leadEnabled" : "leadOff")}
            </p>}
        <div className="mt-3 flex flex-wrap gap-3">
            <Button type="button" onClick={() => choose(false)}>{t("deny")}</Button>
            {(!active || contactLeadEnabled) && <Button type="button" variant="outline" aria-disabled={leadAlreadyAllowed || undefined} onClick={() => {
                if (!leadAlreadyAllowed) choose(true);
            }}>{t("allow")}</Button>}
        </div>
    </section>;
}
