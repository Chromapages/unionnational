"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { getTrackingChoice, setTrackingChoice, subscribeTrackingChoice } from "@/lib/analytics/privacy";
import { usePathname } from "@/i18n/navigation";
import { useContactDraftNavigation } from "@/components/contact/ContactDraftNavigation";
import { Button } from "@/components/ui/Button";
import { useMetaConfig } from "@/components/seo/MetaReviewedBoundary";

function measureFloatingNotice(description: HTMLParagraphElement | null) {
    const notice = description?.closest("section");
    if (!notice || getComputedStyle(notice).position !== "fixed") return;

    const root = document.documentElement;
    const measure = () => {
        const bottomOffset = Number.parseFloat(getComputedStyle(notice).bottom) || 0;
        root.style.setProperty("--floating-cookie-inset", `${notice.offsetHeight + bottomOffset}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(notice);
    window.addEventListener("resize", measure);
    return () => {
        observer.disconnect();
        window.removeEventListener("resize", measure);
        root.style.removeProperty("--floating-cookie-inset");
    };
}

export function CookieConsentBanner({ placement = "floating" }: { placement?: "floating" | "contact-inline" }) {
    const t = useTranslations("CookieConsent");
    const meta = useMetaConfig();
    const pathname = usePathname();
    const navigation = useContactDraftNavigation();
    const choice = useSyncExternalStore<boolean | null | undefined>(subscribeTrackingChoice, getTrackingChoice, () => undefined);

    const inline = placement === "contact-inline";
    if (choice !== null || (!inline && pathname === "/contact")) return null;

    function choose(allowed: boolean) {
        setTrackingChoice(allowed);
        if (inline) {
            const target = navigation?.getProtection().kind === "draft" ? "[data-contact-stage]" : "[data-contact-intro]";
            document.querySelector<HTMLElement>(`[data-contact-scope] ${target}`)?.focus();
        }
    }

    return (
        <section aria-labelledby="cookie-consent-title" aria-describedby="cookie-consent-description" className={inline
            ? "border-b border-gold-500/40 bg-brand-500 px-4 py-4 text-white sm:px-6"
            : "fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-4 z-50 max-h-[70dvh] overflow-y-auto rounded-xl border border-gold-500/40 bg-brand-500 p-4 text-white shadow-lg md:left-8 md:right-auto md:max-w-md"}>
            <div className={inline ? "mx-auto max-w-7xl" : undefined}>
            <h2 id="cookie-consent-title" className="font-heading text-lg font-semibold">{t("title")}</h2>
            <p ref={measureFloatingNotice} id="cookie-consent-description" className="mt-2 text-sm leading-relaxed text-brand-50">
                {t("description")}{meta && <> {t("metaSeparate")}</>}
            </p>
            <div className={inline ? "mt-4 grid max-w-md grid-cols-2 gap-3" : "mt-4 grid grid-cols-2 gap-3"}>
                <Button unstyled type="button" onClick={() => choose(false)} className="min-h-11 min-w-0 rounded-md border border-gold-500 px-2 py-2 text-sm font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300">
                    {t("essentialOnly")}
                </Button>
                <Button unstyled type="button" onClick={() => choose(true)} className="min-h-11 min-w-0 rounded-md border border-gold-500 px-2 py-2 text-sm font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300">
                    {t(meta ? "allowOtherTools" : "acceptAll")}
                </Button>
            </div>
            </div>
        </section>
    );
}
