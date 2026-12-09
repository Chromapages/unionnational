"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { canUseMetaTracking, subscribeMetaConsent } from "@/lib/analytics/meta-consent";
import type { MetaClientConfig } from "@/lib/analytics/meta-config";
import { ownsContactPixel } from "./MetaPixel";
import { sendMetaImage } from "@/lib/analytics/meta-browser-events";

export function MetaPageView({ config, reviewedPath }: { config: MetaClientConfig; reviewedPath: string }) {
    const pathname = usePathname();
    const allowed = useSyncExternalStore(subscribeMetaConsent, canUseMetaTracking, () => false);
    const sent = useRef(false);

    useEffect(() => {
        const { origin, pathname: currentPath } = window.location;
        if (sent.current || !allowed || !canUseMetaTracking() || pathname !== reviewedPath ||
            currentPath !== reviewedPath || origin !== config.origin) return;
        if (("fbq" in window || "_fbq" in window) && !ownsContactPixel(config.pixelId, reviewedPath)) return;

        sent.current = true;
        sendMetaImage(config.pixelId, config.origin + reviewedPath, { name: "PageView" });
    }, [allowed, config.origin, config.pixelId, pathname, reviewedPath]);

    return null;
}
