"use client";

import Script from "next/script";
import { useLayoutEffect } from "react";
import { useOptionalTracking } from "@/components/privacy/TrackingPreferences";
import { useCspNonce } from "@/components/security/CspNonceProvider";
import { canUseOptionalTracking } from "@/lib/analytics/privacy";
import type { MetaClientConfig } from "@/lib/analytics/meta-config";

type Pixel = ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue: unknown[][]; loaded: boolean; version: string; push?: Pixel };
type PixelWindow = Window & { fbq?: Pixel; _fbq?: Pixel };

function installPixelQueue() {
    const win = window as PixelWindow;
    if (win.fbq) return;
    const pixel = function (...args: unknown[]) {
        if (!canUseOptionalTracking()) { pixel.queue = []; return; }
        if (pixel.callMethod) pixel.callMethod(...args);
        else if (pixel.queue.length < 50) pixel.queue.push(args);
    } as Pixel;
    pixel.queue = [];
    pixel.loaded = true;
    pixel.version = "2.0";
    pixel.push = pixel;
    win.fbq = pixel;
    win._fbq = pixel;
}

function isMetaLocationAllowed({ origin, approvedPageKeys }: MetaClientConfig) {
    const { href, pathname } = window.location;
    return href === origin + pathname &&
        approvedPageKeys.some(key => pathname === `/en/${key}` || pathname === `/es/${key}`);
}

export function MetaPixel({ config }: { config: MetaClientConfig }) {
    const optionalTracking = useOptionalTracking();
    const nonce = useCspNonce();
    const enabled = optionalTracking && isMetaLocationAllowed(config);
    useLayoutEffect(() => { if (enabled) installPixelQueue(); }, [enabled]);
    if (!enabled) return null;
    return <Script id="meta-pixel-library" src="https://connect.facebook.net/en_US/fbevents.js" nonce={nonce} strategy="afterInteractive" onLoad={() => {
        if (!canUseOptionalTracking() || !isMetaLocationAllowed(config)) return;
        const pixel = (window as PixelWindow).fbq;
        pixel?.("init", config.pixelId);
        pixel?.("track", "PageView");
    }} />;
}
