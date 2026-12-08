"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { canUseMetaTracking, subscribeMetaConsent } from "@/lib/analytics/meta-consent";
import type { MetaClientConfig } from "@/lib/analytics/meta-config";
import { ownsContactPixel } from "./MetaPixel";

export function MetaPageView({ config, reviewedPath }: { config: MetaClientConfig; reviewedPath: string }) {
    const pathname = usePathname();
    const allowed = useSyncExternalStore(subscribeMetaConsent, canUseMetaTracking, () => false);
    const sent = useRef(false);

    useEffect(() => {
        const { origin, pathname: currentPath } = window.location;
        if (sent.current || !allowed || !canUseMetaTracking() || pathname !== reviewedPath ||
            currentPath !== reviewedPath || origin !== config.origin) return;
        if (("fbq" in window || "_fbq" in window) && !ownsContactPixel(config.pixelId, reviewedPath)) return;

        const params = new URLSearchParams({
            id: config.pixelId,
            ev: "PageView",
            dl: config.origin + reviewedPath,
            ts: String(Date.now()),
            noscript: "1",
        });
        const pixel = new Image(1, 1);
        pixel.alt = "";
        pixel.hidden = true;
        pixel.referrerPolicy = "no-referrer";
        pixel.onload = pixel.onerror = () => pixel.remove();
        sent.current = true;
        // The Meta image integration needs an attached image for in-app iOS browsers.
        document.body.append(pixel);
        pixel.src = `https://www.facebook.com/tr?${params}`;
    }, [allowed, config.origin, config.pixelId, pathname, reviewedPath]);

    return null;
}
