"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { getMetaConsentStatus } from "@/lib/analytics/meta-consent";
import type { MetaClientConfig } from "@/lib/analytics/meta-config";
import { isMetaContactPath, isMetaPageViewOnly, resolveMetaLocation } from "@/lib/analytics/meta-page-policy";
import { MetaPageView } from "./MetaPageView";
import { getMetaLoadedPath, isolateMetaDocument, MetaPixel, subscribeMetaDocument } from "./MetaPixel";

const Config = createContext<MetaClientConfig | null>(null);

export function MetaTrackingProvider({ config, children }: { config: MetaClientConfig | null; children: ReactNode }) {
    return <Config.Provider value={config}>{children}</Config.Provider>;
}

export function useMetaConfig() {
    return useContext(Config);
}

export function mustIsolateMetaLocation(config: MetaClientConfig, href: string) {
    const loaded = getMetaLoadedPath();
    if (!loaded) return false;
    if (isMetaContactPath(loaded)) {
        // In-page anchors can move focus without exposing another document's content.
        return href.split("#", 1)[0] !== config.origin + loaded;
    }
    const path = resolveMetaLocation(href, config);
    // A missing or unpublished article can resolve without rendering its page-owned proof boundary.
    return path === null || (path !== loaded && /^\/(?:en|es)\/blog\//.test(path) && getMetaConsentStatus() !== "unavailable");
}

export function MetaReviewedBoundary({ pathname, approved, children }: { pathname: string; approved: boolean; children: ReactNode }) {
    const config = useMetaConfig();
    const locale = useLocale();
    const blocked = useSyncExternalStore(subscribeMetaDocument, () =>
        Boolean(config && !approved && getMetaLoadedPath()), () => false);
    useEffect(() => {
        if (blocked && getMetaConsentStatus() !== "unavailable") isolateMetaDocument(window.location.href);
    }, [blocked]);
    if (blocked) return <div role="status" className="min-h-32 p-6 text-center text-brand-900">{locale === "es" ? "Página no disponible en este documento." : "Page unavailable in this document."}</div>;
    const tracking = approved && config && (isMetaPageViewOnly(pathname)
        ? <>
            <MetaPageView key={pathname} config={config} reviewedPath={pathname} />
            {config.contactLeadEnabled && isMetaContactPath(pathname) && <MetaPixel config={config} reviewedPath={pathname} />}
        </>
        : <MetaPixel config={config} reviewedPath={pathname} />);
    return <>{tracking}{children}</>;
}
