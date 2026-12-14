import "server-only";
import { getMetaClientConfig } from "../meta-config";
import { META_FORM_COOKIE, META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER } from "../meta-lead-grant";
import { readMetaRequestGrant } from "./meta-request-grant";

// Callers must separately establish a fresh acceptance.
export function publicLeadPixel(request: Request): string | undefined {
    if (request.method !== "POST" || !request.headers.has(META_FORM_GRANT_HEADER) ||
        request.signal.aborted || request.headers.get("sec-fetch-site") !== "same-origin" ||
        !readMetaRequestGrant(request, META_FORM_COOKIE, META_FORM_GRANT_HEADER)) return;
    const config = getMetaClientConfig();
    if (!config?.publicFormLeads || request.headers.get("origin") !== config.origin) return;
    return config.pixelId;
}

export function publicLeadHeaders(request: Request, delivery: Response): HeadersInit | undefined {
    if (!delivery.ok || delivery.headers.get("X-Lead-Confirmed") !== "1" || !delivery.headers.get("X-Lead-Receipt") || delivery.headers.has("X-Lead-Duplicate")) return;
    const pixel = publicLeadPixel(request);
    if (pixel) return { [META_FORM_PIXEL_HEADER]: pixel, "Cache-Control": "private, no-store" };
}
