import { submitContactForm } from "@/app/[locale]/contact/actions";
import { issueMetaContactReceipt } from "@/lib/analytics/server/meta-contact-lead";
import { META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER, META_LEAD_COOKIE, META_LEAD_GRANT_HEADER } from "@/lib/analytics/meta-lead-grant";
import { readMetaRequestGrant } from "@/lib/analytics/server/meta-request-grant";
import { publicLeadPixel } from "@/lib/analytics/server/meta-public-lead";
import { readLeadJson } from "@/lib/intake/shared";
import { z } from "zod";

const headers = { "Cache-Control": "private, no-store, max-age=0" };

export async function POST(request: Request) {
    if (!request.headers.get("origin") || request.headers.get("sec-fetch-site") === "cross-site") {
        return Response.json({ acknowledged: false }, { status: 403, headers });
    }
    const body = await readLeadJson(request);
    if (!body.ok) return Response.json({ acknowledged: false }, { status: body.status, headers });
    if (!body.value || typeof body.value !== "object" || Array.isArray(body.value)) {
        return Response.json({ acknowledged: false }, { status: 400, headers });
    }
    const form = new FormData();
    for (const [key, value] of Object.entries(body.value)) {
        if (key === "industry" || typeof value !== "string") {
            return Response.json({ acknowledged: false }, { status: 400, headers });
        }
        form.append(key, value);
    }
    if (!z.string().uuid().safeParse(form.get("submissionId")).success) return Response.json({ acknowledged: false }, { status: 400, headers });
    const result = await submitContactForm(null, form);
    if (result.status === "success" && result.acknowledged) {
        if (request.headers.has(META_FORM_GRANT_HEADER)) {
            // Require both grants for this transport. Never issue an SDK receipt alongside it.
            const pixel = result.newlyAccepted && readMetaRequestGrant(request, META_LEAD_COOKIE, META_LEAD_GRANT_HEADER)
                ? publicLeadPixel(request) : undefined;
            return Response.json({ acknowledged: true }, {
                headers: pixel ? { ...headers, [META_FORM_PIXEL_HEADER]: pixel } : headers,
            });
        }
        const measurementReceipt = result.newlyAccepted
            ? issueMetaContactReceipt(request, form.get("locale"))
            : undefined;
        return Response.json({ acknowledged: true, ...(measurementReceipt && { measurementReceipt }) }, { headers });
    }
    const status = result.status === "error" ? result.conflict ? 409 : result.unconfirmed ? 503 : 400 : 400;
    return Response.json({ acknowledged: false }, { status, headers });
}
