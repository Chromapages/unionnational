"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getMetaConsentStatus, getMetaFormGrant, getMetaExpansionGrant, getMetaLeadGrant, setMetaConsent, subscribeMetaConsent } from "@/lib/analytics/meta-consent";
import { getMetaLoadedPath, isolateMetaDocument } from "@/components/seo/MetaPixel";
import { useMetaConfig } from "@/components/seo/MetaReviewedBoundary";
import { Button } from "@/components/ui/Button";
import { isMetaContactPath } from "@/lib/analytics/meta-page-policy";

export function MetaConsentControls() {
    const config = useMetaConfig();
    const expansion = Boolean(config?.bookViews || config?.bookCart || config?.bookPurchase || config?.contactClicks);
    return config ? <MetaConsentOptions contactLeadEnabled={config.contactLeadEnabled === true} expansion={expansion} forms={config.publicFormLeads === true} /> : null;
}

function MetaConsentOptions({ contactLeadEnabled, expansion, forms }: { forms: boolean; contactLeadEnabled: boolean; expansion: boolean }) {
    const t = useTranslations("MetaConsent");
    const headingId = useId();
    const status = useSyncExternalStore(subscribeMetaConsent, getMetaConsentStatus, () => "undecided");
    const leadGrant = useSyncExternalStore(subscribeMetaConsent, getMetaLeadGrant, () => null);
    const expansionGrant = useSyncExternalStore(subscribeMetaConsent, getMetaExpansionGrant, () => null);
    const formGrant = useSyncExternalStore(subscribeMetaConsent, getMetaFormGrant, () => null);
    const [saveError, setSaveError] = useState<"unavailable" | "leadUnavailable" | "expansionUnavailable" | "formsUnavailable" | null>(null);
    const active = status === "default" || status === "granted";
    const offerOptIn = !active || contactLeadEnabled || expansion;
    const fullyAllowed = active && (!contactLeadEnabled || Boolean(leadGrant)) && (!expansion || Boolean(expansionGrant)) && (!forms || Boolean(formGrant));
    const pageViewStatus = status === "default" ? "defaultEnabled" : status === "granted" ? "enabled" : "disabled";

    function choose(allowed: boolean) {
        const prior = getMetaConsentStatus();
        const result = forms ? setMetaConsent(allowed, contactLeadEnabled, expansion, true)
            : expansion ? setMetaConsent(allowed, contactLeadEnabled, true) : setMetaConsent(allowed, contactLeadEnabled);
        const errors = { "forms-unsaved": "formsUnavailable", unsaved: "unavailable", "lead-unsaved": "leadUnavailable", "expansion-unsaved": "expansionUnavailable" } as const;
        setSaveError(result in errors ? errors[result as keyof typeof errors] : null);
        const loadedPath = getMetaLoadedPath();
        if (allowed && prior !== "default" && prior !== "granted" && (result === "saved" || result === "lead-unsaved" || result === "expansion-unsaved" || result === "forms-unsaved") &&
            loadedPath && !isMetaContactPath(loadedPath)) {
            isolateMetaDocument(window.location.href);
        }
    }

    return <section aria-labelledby={headingId} className="mt-5 border-t border-slate-200 pt-4">
        <h3 id={headingId} className="font-heading font-bold">{t("heading")}</h3>
        <p className="mt-2 text-sm leading-relaxed">{t("description")} <Link href="/legal/privacy-policy" className="underline">{t("privacyPolicy")}</Link></p>
        {contactLeadEnabled && <p className="mt-2 text-sm leading-relaxed">{t("leadDescription")}</p>}
        {forms && <p className="mt-2 text-sm leading-relaxed">{t("formsDescription")}</p>}
        {expansion && <p className="mt-2 text-sm leading-relaxed">{t("expansionDescription")}</p>}
        {saveError || status === "unavailable" ? <p role="alert" className="mt-2 text-sm font-semibold">{t(saveError ?? "unavailable")}</p>
            : <p role="status" className="mt-2 text-sm font-semibold">
                {t(pageViewStatus)} {contactLeadEnabled && active && t(leadGrant ? "leadEnabled" : "leadOff")}
                {forms && active && <> {t(formGrant ? "formsEnabled" : "formsOff")}</>}
                {expansion && active && <> {t(expansionGrant ? "expansionEnabled" : "expansionOff")}</>}
            </p>}
        <div className="mt-3 flex flex-wrap gap-3">
            <Button type="button" onClick={() => choose(false)}>{t("deny")}</Button>
            {offerOptIn && <Button type="button" variant="outline" aria-disabled={fullyAllowed || undefined} onClick={() => {
                if (!fullyAllowed) choose(true);
            }}>{t("allow")}</Button>}
        </div>
    </section>;
}
