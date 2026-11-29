import { publicEnv } from "@/lib/config/env";
import { safeHref } from "@/lib/security/content-urls";

/**
 * Canonical on-site booking destination. It hosts the active Agent CRM calendar
 * and keeps every booking CTA on a URL we control.
 */
export const BOOKING_ROUTE = "/book";
export const DEFAULT_GHL_CALENDAR_URL = "https://link.agent-crm.com/widget/booking/sBGopjvf9OdyrfgWqOJx";

export function normalizeBookingReturnTo(value?: string): string | null {
    if (!value || !/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?)?(?:#[a-z0-9_-]+)?$/i.test(value)) return null;
    const path = value.replace(/^\/(?:en|es)(?:\/|(?=#|$))/, "/");
    if (path === "/#contact") return "/#how-it-works";
    return /^\/book(?:\/|#|$)/.test(path) ? null : path;
}

export function getBookingCtaText(localizedText: string | null | undefined, fallbackText: string) {
    return localizedText?.trim() || fallbackText;
}

function isLegacyContactBookingUrl(url: string) {
    try {
        const canonicalUrl = new URL(publicEnv.baseUrl);
        const parsedUrl = new URL(url, canonicalUrl);
        const hasExplicitOrigin = /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(url);
        const normalizeHostname = (hostname: string) => hostname.replace(/^www\./i, "").toLowerCase();

        if (
            hasExplicitOrigin
            && normalizeHostname(parsedUrl.hostname) !== normalizeHostname(canonicalUrl.hostname)
        ) {
            return false;
        }

        return /^\/(?:en\/|es\/)?contact\/?$/.test(parsedUrl.pathname);
    } catch {
        return false;
    }
}

/**
 * Retains intentionally configured destinations, but prevents legacy Calendly
 * links from routing visitors to retired or invalid scheduling pages.
 */
export function getBookingHref(configuredUrl?: string | null): string {
    // A validated return path belongs in the query; encoded slashes in URL paths remain forbidden.
    const bookingContext = configuredUrl?.trim().match(/^\/book\?returnTo=([^&]{0,2000})$/);
    if (bookingContext) {
        try {
            const returnTo = normalizeBookingReturnTo(decodeURIComponent(bookingContext[1]));
            if (returnTo) return `${BOOKING_ROUTE}?returnTo=${encodeURIComponent(returnTo)}`;
        } catch {
            // Malformed query encoding falls back to the calendar without return context.
        }
        return BOOKING_ROUTE;
    }
    const url = safeHref(configuredUrl?.trim(), { contact: true });

    if (!url) return BOOKING_ROUTE;
    if (isLegacyContactBookingUrl(url)) return BOOKING_ROUTE;

    try {
        const hostname = new URL(url).hostname.toLowerCase();
        if (hostname === "calendly.com" || hostname.endsWith(".calendly.com")) {
            return BOOKING_ROUTE;
        }
    } catch {
        // Relative application routes are valid CTA destinations.
    }

    return url;
}

export function isExternalBookingHref(href: string): boolean {
    try {
        const canonicalUrl = new URL(publicEnv.baseUrl);
        return new URL(href, canonicalUrl).origin !== canonicalUrl.origin;
    } catch {
        return false;
    }
}

export function isCtaAvailabilityActive(text?: string, endDate?: string, now = Date.now()): boolean {
    if (!text?.trim() || !endDate) return false;
    const expiration = Date.parse(`${endDate}T23:59:59.999Z`);
    return Number.isFinite(expiration) && now <= expiration;
}
