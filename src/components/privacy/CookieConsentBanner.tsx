"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { getTrackingChoice, setTrackingChoice, subscribeTrackingChoice } from "@/lib/analytics/privacy";
import { usePathname } from "@/i18n/navigation";
import { useContactDraftNavigation } from "@/components/contact/ContactDraftNavigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const consentButtonClassName = "min-w-0 border-gold-500 bg-transparent px-2 font-sans font-semibold text-white hover:border-gold-500 hover:bg-white/10 focus-visible:outline-offset-2 focus-visible:outline-gold-300";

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
        <Card asChild className={`border-gold-500/40 bg-brand-500 text-white ${inline
            ? "rounded-none border-x-0 border-t-0 px-4 py-4 sm:px-6"
            : "fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-4 z-50 max-h-[70dvh] overflow-y-auto p-4 shadow-lg md:left-8 md:right-auto md:max-w-md"}`}>
            <section aria-labelledby="cookie-consent-title" aria-describedby="cookie-consent-description">
                <div className={inline ? "mx-auto max-w-7xl" : undefined}>
                    <h2 id="cookie-consent-title" className="font-heading text-lg font-semibold">{t("title")}</h2>
                    <p ref={measureFloatingNotice} id="cookie-consent-description" className="mt-2 text-sm leading-relaxed text-brand-50">{t("description")}</p>
                    <div className={inline ? "mt-4 grid max-w-md grid-cols-2 gap-3" : "mt-4 grid grid-cols-2 gap-3"}>
                        <Button variant="outline" size="sm" className={consentButtonClassName} onClick={() => choose(false)}>
                            {t("essentialOnly")}
                        </Button>
                        <Button variant="outline" size="sm" className={consentButtonClassName} onClick={() => choose(true)}>
                            {t("acceptAll")}
                        </Button>
                    </div>
                </div>
            </section>
        </Card>
    );
}
