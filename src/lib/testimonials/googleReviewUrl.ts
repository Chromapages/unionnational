const googleMapsOrigin = /^https:\/\/(?:(?:www\.)?google\.com|maps\.google\.com)(?=\/)/i;
const placeId = /^[A-Za-z0-9_-]+$/;

/** Accept direct Google Maps business listings and review links, not redirects or generic searches. */
export function isGoogleReviewUrl(value: unknown): value is string {
    if (typeof value !== "string" || value.length > 2048 || /[\u0000-\u0020\u007f\\]/.test(value) || !googleMapsOrigin.test(value)) return false;
    try {
        const { pathname, searchParams, username, password } = new URL(value);
        if (username || password) return false;
        if (/^\/maps\/(?:place|reviews)\/[^/]+(?:\/|$)/.test(pathname)) return true;
        if (pathname !== "/maps" && pathname !== "/maps/") return false;
        return placeId.test(searchParams.get("place_id") ?? "") || /^place_id:[A-Za-z0-9_-]+$/.test(searchParams.get("q") ?? "");
    } catch {
        return false;
    }
}
