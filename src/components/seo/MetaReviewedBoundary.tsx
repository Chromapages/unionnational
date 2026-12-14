"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { registerPublicForms } from "@/lib/analytics/meta-public-lead";
import { getMetaConsentStatus } from "@/lib/analytics/meta-consent";
import type { MetaClientConfig } from "@/lib/analytics/meta-config";
import { isMetaContactPath, isMetaExpansionPageView, isMetaPageViewOnly, isMetaScriptFreeExpansion, isMetaShopPath, resolveMetaLocation } from "@/lib/analytics/meta-page-policy";
import { MetaPageView } from "./MetaPageView";
import { getMetaLoadedPath, isolateMetaDocument, MetaPixel, subscribeMetaDocument } from "./MetaPixel";
import { MetaPublicInteractions } from "./MetaPublicInteractions";

const Config = createContext<MetaClientConfig | null>(null);

export function MetaTrackingProvider({ config, children }: { config: MetaClientConfig | null; children: ReactNode }) {
    useEffect(() => registerPublicForms(config), [config]);
    return <Config.Provider value={config}>{children}</Config.Provider>;
}

export function useMetaConfig() {
    return useContext(Config);
}

export function mustIsolateMetaLocation(config: MetaClientConfig, href: string) {
    const loaded = getMetaLoadedPath();
    if (!loaded) return false;
    if (isMetaContactPath(loaded) || isMetaShopPath(loaded)) {
        // In-page anchors can move focus without exposing another document's content.
        return href.split("#", 1)[0] !== config.origin + loaded;
    }
    const path = resolveMetaLocation(href, config);
    // A missing or unpublished article can resolve without rendering its page-owned proof boundary.
    return path === null || (path !== loaded && /^\/(?:en|es)\/blog\//.test(path) && getMetaConsentStatus() !== "unavailable");
}

export function MetaReviewedBoundary({ pathname, approved, cart = false, children }: { pathname: string; approved: boolean; cart?: boolean; children: ReactNode }) {
    const config = useMetaConfig();
    const locale = useLocale();
    const blocked = useSyncExternalStore(subscribeMetaDocument, () =>
        Boolean(config && getMetaLoadedPath() &&
            (!approved || getMetaLoadedPath() !== pathname && isMetaScriptFreeExpansion(pathname, config))), () => false);
    useEffect(() => {
        if (blocked && getMetaConsentStatus() !== "unavailable") isolateMetaDocument(window.location.href);
    }, [blocked]);
    if (blocked) return <div role="status" className="min-h-32 p-6 text-center text-brand-900">{locale === "es" ? "Página no disponible en este documento." : "Page unavailable in this document."}</div>;
    if (!approved || !config) return <>{children}</>;
    const expansionPage = config.expansionPageKeys?.some(key => key === pathname);
    const pageView = isMetaPageViewOnly(pathname) || (expansionPage && config.publicPageViews && isMetaExpansionPageView(pathname));
    const cartSdk = Boolean(expansionPage && cart && config.bookCart && isMetaShopPath(pathname));
    const loadSdk = isMetaContactPath(pathname) ? config.contactLeadEnabled
        : cartSdk || (!pageView && !isMetaScriptFreeExpansion(pathname, config));
    const interactions = (expansionPage && isMetaShopPath(pathname) && (config.bookViews || config.bookCart)) ||
        (isMetaContactPath(pathname) && config.contactClicks);
    return <>
        {pageView && <MetaPageView key={pathname} config={config} reviewedPath={pathname} />}
        {loadSdk && <MetaPixel config={config} reviewedPath={pathname} cart={cartSdk} />}
        {interactions && <MetaPublicInteractions key={`interactions:${pathname}`} config={config} path={pathname} cart={cart} />}
        {children}
    </>;
}
