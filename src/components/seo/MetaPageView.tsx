"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { canUseMetaTracking, subscribeMetaConsent } from "@/lib/analytics/meta-consent";
import type { MetaClientConfig } from "@/lib/analytics/meta-config";

export function MetaPageView({ config, reviewedPath }: { config: MetaClientConfig; reviewedPath: string }) {
    const pathname = usePathname();
    const allowed = useSyncExternalStore(subscribeMetaConsent, canUseMetaTracking, () => false);
    const sent = useRef(false);

    useEffect(() => {
        const { origin, pathname: currentPath } = window.location;
        if (sent.current || !allowed || !canUseMetaTracking() || pathname !== reviewedPath ||
            currentPath !== reviewedPath || origin !== config.origin || "fbq" in window || "_fbq" in window) return;

        const params = new URLSearchParams({
            id: config.pixelId,
            ev: "PageView",
            dl: config.origin + reviewedPath,
            ts: String(Date.now()),
            noscript: "1",
        });
        // Meta's image endpoint needs no script, form hooks, URL parameters, or referrer.
        const pixel = new Image(1, 1);
        pixel.referrerPolicy = "no-referrer";
        sent.current = true;
        pixel.src = `https://www.facebook.com/tr?${params}`;
    }, [allowed, config.origin, config.pixelId, pathname, reviewedPath]);

    return null;
}
