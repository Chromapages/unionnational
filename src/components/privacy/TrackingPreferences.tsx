"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/Dialog";
import { useContactDraftNavigation } from "@/components/contact/ContactDraftNavigation";
import { canUseOptionalTracking, getTrackingChoice, getTrackingExpiry, haveOptionalToolsLoaded, isTrackingPageAllowed, markOptionalToolsLoaded, setTrackingChoice, subscribeTrackingChoice } from "@/lib/analytics/privacy";
import { getMetaConsentExpiry, getMetaConsentStatus, setMetaConsent, subscribeMetaConsent } from "@/lib/analytics/meta-consent";
import { getMetaLoadedPath, isolateMetaDocument } from "@/components/seo/MetaPixel";
import { mustIsolateMetaLocation, useMetaConfig } from "@/components/seo/MetaReviewedBoundary";
import { MetaConsentControls } from "./MetaConsentControls";
import { isMetaContactPath } from "@/lib/analytics/meta-page-policy";

export function useOptionalTracking() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const target = `${pathname || "/"}${searchParams?.toString() ? "?" + searchParams.toString() : ""}`;
    const enabled = useSyncExternalStore(subscribeTrackingChoice, () => {
        return canUseOptionalTracking() && isTrackingPageAllowed(target);
    }, () => false);
    // Layout effects complete before next/script inserts afterInteractive scripts.
    // Marking at load start also covers a request that finishes after navigation.
    useLayoutEffect(() => { if (enabled) markOptionalToolsLoaded(); }, [enabled]);
    return enabled;
}

const COPY = {
    en: { label: "Privacy preferences", title: "Optional analytics and chat", description: "Choose whether to enable optional analytics, marketing tools, and chat on general website pages. Booking and contact forms work with these tools off. You can change this choice here at any time.", allow: "Enable optional tools", deny: "Keep optional tools off", enabled: "Optional tools enabled on eligible pages.", disabled: "Optional tools are off.", close: "Close preferences" },
    es: { label: "Preferencias de privacidad", title: "Analítica y chat opcionales", description: "Elija si desea activar la analítica, las herramientas de marketing y el chat opcionales en las páginas generales del sitio. Las reservas y los formularios de contacto funcionan con estas herramientas desactivadas. Puede cambiar su elección aquí en cualquier momento.", allow: "Activar herramientas opcionales", deny: "Mantener herramientas desactivadas", enabled: "Herramientas opcionales activadas en páginas elegibles.", disabled: "Las herramientas opcionales están desactivadas.", close: "Cerrar preferencias" },
};
const RELOAD_NOTE = {
    en: "Changing this preference reloads the page and may clear your entries.",
    es: "Cambiar esta preferencia recarga la página y podría borrar lo que haya ingresado.",
};

export function TrackingPreferencesGuard() {
    const meta = useMetaConfig();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const choice = useSyncExternalStore(subscribeTrackingChoice, getTrackingChoice, () => null);
    useEffect(() => {
        const handleLink = (event: MouseEvent) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
            if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
            const target = new URL(anchor.href, window.location.href);
            if (target.origin !== window.location.origin) return;
            const isolateMeta = meta && mustIsolateMetaLocation(meta, target.href);
            const isolateLegacy = haveOptionalToolsLoaded() && !isTrackingPageAllowed(target.href);
            const enterContact = meta?.contactLeadEnabled && isMetaContactPath(target.pathname) && !isMetaContactPath(window.location.pathname);
            if (!isolateMeta && !isolateLegacy && !enterContact) return;
            // Let the browser commit a fragment-only link before the history/hash guard reloads it.
            if (isolateMeta && target.pathname === window.location.pathname && target.search === window.location.search && target.hash !== window.location.hash) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            if (getMetaLoadedPath()) isolateMetaDocument(target.href, true);
            else window.location.assign(target.href);
        };
        const protectHistory = () => {
            if (meta && mustIsolateMetaLocation(meta, window.location.href)) isolateMetaDocument(window.location.href);
            else if (haveOptionalToolsLoaded() && !isTrackingPageAllowed(window.location.href)) window.location.reload();
        };
        document.addEventListener("click", handleLink, true);
        window.addEventListener("popstate", protectHistory);
        if (meta) window.addEventListener("hashchange", protectHistory);
        return () => {
            document.removeEventListener("click", handleLink, true);
            window.removeEventListener("popstate", protectHistory);
            window.removeEventListener("hashchange", protectHistory);
        };
    }, [pathname, searchParams, choice, meta]);
    useEffect(() => {
        const expiresAt = getTrackingExpiry();
        if (choice !== true || !expiresAt) return;
        let timer: number | undefined;
        const scheduleExpiry = () => {
            const remaining = expiresAt - Date.now();
            if (remaining <= 0) { setTrackingChoice(false); return; }
            timer = window.setTimeout(scheduleExpiry, Math.min(remaining, 86400000));
        };
        scheduleExpiry();
        return () => window.clearTimeout(timer);
    }, [choice]);
    useEffect(() => {
        if (!meta) return;
        let timer: number | undefined;
        const schedule = () => {
            window.clearTimeout(timer);
            const expiry = getMetaConsentExpiry();
            if (expiry === null) return;
            timer = window.setTimeout(() => {
                if (getMetaConsentStatus() === "undecided") setMetaConsent(false);
                else schedule();
            }, Math.max(0, Math.min(expiry - Date.now(), 86_400_000)));
        };
        const unsubscribe = subscribeMetaConsent(schedule);
        schedule();
        return () => { window.clearTimeout(timer); unsubscribe(); };
    }, [meta]);
    return null;
}

export function TrackingPreferences({ locale = "en" }: { locale?: string }) {
    const copy = COPY[locale === "es" ? "es" : "en"];
    const protection = useContactDraftNavigation()?.protection;
    const showReloadNote = Boolean(protection && protection.kind !== "clear");
    const choice = useSyncExternalStore(subscribeTrackingChoice, getTrackingChoice, () => null);
    const [open, setOpen] = useState(false);
    const openerRef = useRef<HTMLButtonElement>(null);
    // A choice must reload the document to remove previously loaded third-party code.
    function choose(allowed: boolean) {
        setTrackingChoice(allowed);
        setOpen(false);
        window.location.reload();
    }
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button unstyled ref={openerRef} className="inline-flex min-h-11 items-center rounded-md border border-white/15 px-3 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500">{copy.label}</Button>
            </DialogTrigger>
            <DialogContent
                data-privacy-preferences-dialog
                staticOverlay
                overlayClassName="bg-black/50"
                layerClassName="pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-[calc(1rem+env(safe-area-inset-bottom,0px))]"
                className="max-h-[calc(100dvh-2rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overscroll-contain text-left"
                onInteractOutside={event => event.preventDefault()}
                onFocusCapture={({ currentTarget, target }) => {
                    // The dialog wraps Tab with preventScroll. Keep the focused choice visible.
                    const panel = currentTarget.getBoundingClientRect();
                    const item = target.getBoundingClientRect();
                    if (item.top < panel.top + 6) currentTarget.scrollTop -= panel.top + 6 - item.top;
                    else if (item.bottom > panel.bottom - 6) currentTarget.scrollTop += item.bottom - panel.bottom + 6;
                }}
                onCloseAutoFocus={event => {
                    event.preventDefault();
                    openerRef.current?.focus({ preventScroll: true });
                }}
            >
                <DialogTitle className="font-heading text-xl font-bold">{copy.title}</DialogTitle>
                <DialogDescription asChild>
                    <div className="mt-3 text-sm leading-relaxed">
                        <p>{copy.description}</p>
                        {showReloadNote && <p className="mt-3 text-slate-700">{RELOAD_NOTE[locale === "es" ? "es" : "en"]}</p>}
                    </div>
                </DialogDescription>
                <p className="mt-3 text-sm font-semibold" role="status">{choice === true ? copy.enabled : copy.disabled}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                    <Button onClick={() => choose(false)}>{copy.deny}</Button>
                    <Button variant="outline" onClick={() => choose(true)}>{copy.allow}</Button>
                </div>
                <MetaConsentControls />
                <DialogClose asChild><Button variant="ghost" className="mt-3">{copy.close}</Button></DialogClose>
            </DialogContent>
        </Dialog>
    );
}
