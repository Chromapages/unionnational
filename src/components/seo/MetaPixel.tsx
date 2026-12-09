"use client";

import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { useCspNonce } from "@/components/security/CspNonceProvider";
import { canUseMetaTracking, getMetaExpansionGrant, getMetaLeadGrant, subscribeMetaConsent } from "@/lib/analytics/meta-consent";
import { isMetaContactPath, isMetaReferrerAllowed, isMetaShopPath, resolveMetaLocation } from "@/lib/analytics/meta-page-policy";
import { navigateWithoutOptionalTools } from "@/lib/analytics/privacy";
import type { MetaClientConfig } from "@/lib/analytics/meta-config";

type Pixel = ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue: unknown[][]; loaded: boolean; version: string; push?: Pixel };
type PixelWindow = Window & { fbq?: Pixel; _fbq?: Pixel };
type Runtime = {
    pixel: Pixel;
    pixelId: string;
    status: "loading" | "ready" | "stopped";
    pathname: string | null;
    loadedPath: string;
    navigating: boolean;
    pending: boolean;
    sent: boolean;
    contactGrant: string | null;
    cartGrant: string | null;
    canDispatch: () => boolean;
};
let runtime: Runtime | undefined;
const LOAD_EVENT = "unt-meta-load-start";

export function getMetaLoadedPath() {
    return typeof window !== "undefined" ? runtime?.loadedPath ?? null : null;
}

export function subscribeMetaDocument(listener: () => void) {
    const unsubscribe = subscribeMetaConsent(listener);
    window.addEventListener(LOAD_EVENT, listener);
    window.addEventListener("hashchange", listener);
    window.addEventListener("popstate", listener);
    return () => {
        unsubscribe();
        window.removeEventListener(LOAD_EVENT, listener);
        window.removeEventListener("hashchange", listener);
        window.removeEventListener("popstate", listener);
    };
}

export function isolateMetaDocument(href: string, assign = false) {
    if (!runtime || runtime.navigating) return;
    runtime.navigating = true;
    if (runtime.contactGrant || runtime.cartGrant) stopPixel(runtime);
    if (href === window.location.href && window.location.hash) window.location.reload();
    else if (assign) window.location.assign(href);
    else navigateWithoutOptionalTools(href);
}

function ownedRuntime(pixelId: string) {
    return runtime?.pixelId === pixelId && runtime.pixel === (window as PixelWindow).fbq ? runtime : undefined;
}

function stopPixel(state: Runtime) {
    if (state.status === "stopped") return;
    state.status = "stopped";
    state.pending = false;
    const { pixel } = state;
    pixel.queue.length = 0;
    // Bypass the app's closed dispatch gate to revoke inside the vendor SDK.
    if (pixel.callMethod) pixel.callMethod("consent", "revoke");
    else pixel.queue.push(["consent", "revoke"]);
}

export function ownsContactPixel(pixelId: string, pathname: string) {
    const state = ownedRuntime(pixelId);
    return Boolean(state?.contactGrant && state.loadedPath === pathname);
}

export function canTrackMetaContactLead(pixelId: string, path: string, grant: string) {
    const state = ownedRuntime(pixelId);
    return state?.status === "ready" && state.contactGrant === grant && state.loadedPath === path &&
        typeof state.pixel.callMethod === "function" && state.canDispatch();
}

export function trackMetaContactLead(pixelId: string, path: string, grant: string, eventId: string) {
    if (canTrackMetaContactLead(pixelId, path, grant)) {
        ownedRuntime(pixelId)?.pixel("trackSingle", pixelId, "Lead", {}, { eventID: eventId });
    }
}

export function trackMetaOfficeClick(pixelId: string, path: string, event: "PhoneLinkClick" | "EmailLinkClick") {
    const state = ownedRuntime(pixelId);
    if (state?.status === "ready" && state.contactGrant && state.loadedPath === path && getMetaExpansionGrant() && state.canDispatch()) {
        state.pixel("trackSingleCustom", pixelId, event);
    }
}

export function trackMetaBookAdded(pixelId: string, path: string, book: string) {
    const state = ownedRuntime(pixelId);
    if (state?.status === "ready" && state.cartGrant && state.loadedPath === path && state.canDispatch()) {
        state.pixel("trackSingle", pixelId, "AddToCart", { content_type: "product", content_ids: [book] });
    }
}

function installPixel(pixelId: string, pathname: string, contactGrant: string | null, cartGrant: string | null, canDispatch: () => boolean) {
    const win = window as PixelWindow;
    if (win.fbq || win._fbq) return;
    const pixel = function (...args: unknown[]) {
        if (!canDispatch()) return;
        if (pixel.callMethod) pixel.callMethod(...args);
        else if (pixel.queue.length < 50) pixel.queue.push(args);
    } as Pixel;
    // Only bootstrap commands may wait in the SDK queue; views must use the current URL.
    pixel.queue = [["set", "autoConfig", false, pixelId], ["init", pixelId]];
    pixel.loaded = true;
    pixel.version = "2.0";
    pixel.push = pixel;
    win.fbq = pixel;
    win._fbq = pixel;
    const state: Runtime = { pixel, pixelId, status: "loading", pathname, loadedPath: pathname, navigating: false, pending: false, sent: false, contactGrant, cartGrant, canDispatch };
    runtime = state;
    const unsubscribe = subscribeMetaConsent(() => {
        if (canDispatch()) return;
        stopPixel(state);
        unsubscribe();
    });
    if (contactGrant || cartGrant) window.addEventListener("pagehide", () => {
        stopPixel(state);
        unsubscribe();
    }, { once: true });
    window.dispatchEvent(new Event(LOAD_EVENT));
    return state;
}

function isMetaLocationAllowed(config: MetaClientConfig, pathname: string) {
    return canUseMetaTracking() &&
        resolveMetaLocation(window.location.href, config) === pathname &&
        isMetaReferrerAllowed(document.referrer, config);
}

function contactGrantFor(config: MetaClientConfig, path: string) {
    if (config.contactLeadEnabled && window.location.href === config.origin + path && document.referrer === "") {
        return getMetaLeadGrant();
    }
    return null;
}

function cartGrantFor(config: MetaClientConfig, path: string) {
    if (config.bookCart && isMetaShopPath(path) && window.location.href === config.origin + path && document.referrer === "") {
        return getMetaExpansionGrant();
    }
    return null;
}

function flushPageView(config: MetaClientConfig, state: Runtime) {
    if (state.status !== "ready" || !state.pending) return;
    state.pending = false;
    if (!state.pathname || !isMetaLocationAllowed(config, state.pathname) ||
        typeof state.pixel.callMethod !== "function") return;
    state.sent = true;
    state.pixel("track", "PageView");
}

export function MetaPixel({ config, reviewedPath, cart = false }: { config: MetaClientConfig; reviewedPath: string; cart?: boolean }) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const nonce = useCspNonce();
    const contact = isMetaContactPath(reviewedPath);
    const restricted = contact || cart;
    const enabled = useSyncExternalStore(subscribeMetaDocument, () =>
        pathname === reviewedPath && (restricted
            ? Boolean(contact ? contactGrantFor(config, reviewedPath) : cartGrantFor(config, reviewedPath))
            : isMetaLocationAllowed(config, reviewedPath)),
    () => false);

    useLayoutEffect(() => {
        const existing = ownedRuntime(config.pixelId);
        // Next commits its canonical URL after rendering the new pathname.
        const contactGrant = contact ? contactGrantFor(config, reviewedPath) : null;
        const cartGrant = cart ? cartGrantFor(config, reviewedPath) : null;
        const eligible = pathname === reviewedPath && (restricted ? Boolean(contactGrant || cartGrant) : isMetaLocationAllowed(config, reviewedPath));
        const canDispatch = contact ? () => contactGrantFor(config, reviewedPath) === contactGrant
            : cart ? () => cartGrantFor(config, reviewedPath) === cartGrant : canUseMetaTracking;
        const state = existing ?? (eligible ? installPixel(config.pixelId, reviewedPath, contactGrant, cartGrant, canDispatch) : undefined);
        if (!state || state.status === "stopped") return;
        if (restricted) {
            if (!eligible || state.contactGrant !== contactGrant || state.cartGrant !== cartGrant) stopPixel(state);
            return;
        }
        if (!canUseMetaTracking()) {
            stopPixel(state);
            return;
        }
        if (state.pathname !== pathname) {
            state.pathname = pathname;
            state.sent = false;
        }
        if (eligible) state.loadedPath = reviewedPath;
        state.pending = eligible && !state.sent;
        flushPageView(config, state);
        return () => { state.pending = false; };
    }, [config, cart, contact, restricted, enabled, pathname, reviewedPath, searchParams]);

    if (!enabled) return null;
    const win = window as PixelWindow;
    const state = ownedRuntime(config.pixelId);
    if (state?.status === "stopped" || (!state && (win.fbq || win._fbq))) return null;
    return <Script id="meta-pixel-library" src="https://connect.facebook.net/en_US/fbevents.js" nonce={nonce} referrerPolicy={restricted ? "no-referrer" : undefined} strategy="afterInteractive" onReady={() => {
        const current = ownedRuntime(config.pixelId);
        if (current?.status !== "loading" || typeof current.pixel.callMethod !== "function") return;
        if (!current.canDispatch()) {
            stopPixel(current);
            return;
        }
        current.status = "ready";
        flushPageView(config, current);
    }} />;
}
