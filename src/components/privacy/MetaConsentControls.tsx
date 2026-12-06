"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getMetaConsentStatus, setMetaConsent, subscribeMetaConsent } from "@/lib/analytics/meta-consent";
import { getMetaLoadedPath, isolateMetaDocument } from "@/components/seo/MetaPixel";
import { useMetaConfig } from "@/components/seo/MetaReviewedBoundary";
import { Button } from "@/components/ui/Button";

export function MetaConsentControls() {
    const config = useMetaConfig();
    return config ? <MetaConsentOptions /> : null;
}

function MetaConsentOptions() {
    const t = useTranslations("MetaConsent");
    const headingId = useId();
    const status = useSyncExternalStore(subscribeMetaConsent, getMetaConsentStatus, () => "undecided");
    const [saveError, setSaveError] = useState(false);
    const active = status === "default" || status === "granted";

    function choose(allowed: boolean) {
        const prior = getMetaConsentStatus();
        const result = setMetaConsent(allowed);
        setSaveError(result === "unsaved");
        if (allowed && prior !== "default" && prior !== "granted" && result === "saved" && getMetaLoadedPath()) {
            isolateMetaDocument(window.location.href);
        }
    }

    return <section aria-labelledby={headingId} className="mt-5 border-t border-slate-200 pt-4">
        <h3 id={headingId} className="font-heading font-bold">{t("heading")}</h3>
        <p className="mt-2 text-sm leading-relaxed">{t("description")} <Link href="/legal/privacy-policy" className="underline">{t("privacyPolicy")}</Link></p>
        {saveError || status === "unavailable" ? <p role="alert" className="mt-2 text-sm font-semibold">{t("unavailable")}</p>
            : <p role="status" className="mt-2 text-sm font-semibold">{t(status === "default" ? "defaultEnabled" : status === "granted" ? "enabled" : "disabled")}</p>}
        <div className="mt-3 flex flex-wrap gap-3">
            <Button type="button" onClick={() => choose(false)}>{t("deny")}</Button>
            {!active && <Button type="button" variant="outline" onClick={() => choose(true)}>{t("allow")}</Button>}
        </div>
    </section>;
}
