"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { getTrackingChoice, haveOptionalToolsLoaded, isTrackingPageAllowed, navigateWithoutOptionalTools, subscribeTrackingChoice } from "@/lib/analytics/privacy";
import { getMetaConsentStatus } from "@/lib/analytics/meta-consent";
import { getMetaLoadedPath, isolateMetaDocument, subscribeMetaDocument } from "@/components/seo/MetaPixel";
import { mustIsolateMetaLocation, useMetaConfig } from "@/components/seo/MetaReviewedBoundary";
import { isMetaContactPath } from "@/lib/analytics/meta-page-policy";

/** Withhold new page DOM before a full navigation discards optional vendor code. */
export function OptionalTrackingBoundary({ children, locale = "en" }: { children: React.ReactNode; locale?: string }) {
    const meta = useMetaConfig();
    const pathname = usePathname() || "/";
    const query = useSearchParams()?.toString() || "";
    const destination = `${pathname}${query ? "?" + query : ""}`;
    const legacyBlocked = useSyncExternalStore(subscribeTrackingChoice, () => {
        return haveOptionalToolsLoaded() && (getTrackingChoice() !== true || !isTrackingPageAllowed(destination)
            || !isTrackingPageAllowed(window.location.href));
    }, () => false);
    const metaBlocked = useSyncExternalStore(subscribeMetaDocument, () => {
        const loaded = getMetaLoadedPath();
        if (!meta || !loaded) return false;
        const consent = getMetaConsentStatus();
        return mustIsolateMetaLocation(meta, meta.origin + destination) ||
            mustIsolateMetaLocation(meta, window.location.href) ||
            (!isMetaContactPath(loaded) && consent !== "default" && consent !== "granted" && consent !== "unavailable");
    }, () => false);
    const blocked = legacyBlocked || metaBlocked;
    useEffect(() => {
        if (!blocked) return;
        if (getMetaLoadedPath()) {
            const { href, origin, hash } = window.location;
            isolateMetaDocument(window.location.pathname === pathname ? href : origin + destination + hash);
        } else {
            navigateWithoutOptionalTools(destination + window.location.hash);
        }
    }, [blocked, destination, pathname]);
    if (blocked) return <div role="status" className="min-h-32 p-6 text-center text-brand-900">{locale === "es" ? "Cargando página…" : "Loading page…"}</div>;
    return children;
}
