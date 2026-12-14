"use server"

import { z } from "zod"
import { logger } from "@/lib/observability/logger"
import { normalizePhone, forwardToGhl, leadFailureStatus } from "@/lib/intake/shared"
import { checkLeadIngress, checkLeadContact } from "@/lib/security/lead-ingress"
import { headers } from "next/headers"
import { getEnv } from "@/lib/config/env"
import { independentAttempt } from "@/lib/analytics/server/independent-lead"
import { META_ATTEMPT_HEADER, META_FORM_GRANT_HEADER, META_PATH_HEADER } from "@/lib/analytics/meta-lead-grant"
import { publicLeadPixel } from "@/lib/analytics/server/meta-public-lead"

const ContactFormSchema = z.object({
    _hpt: z.string().max(200).optional(),
    goal: z.enum(["tax-reduction", "audit-defense", "restructure", "partnership", "industry-inquiry"]),
    industry: z.enum(["restaurants", "construction"]).optional(),
    clientType: z.enum(["business", "individual"]),
    firstName: z.string().trim().min(1, "First name is required").max(100),
    lastName: z.string().trim().min(1, "Last name is required").max(100),
    email: z.string().trim().email("Invalid email address").max(254),
    phone: z.string().trim().max(30).optional(),
    message: z.string().trim().max(2_000).optional(),
    locale: z.enum(["en", "es"]).default("en"),
    submissionId: z.string().uuid().optional(),
    privacy: z.literal(true, { message: "You must agree to the privacy policy" }),
}).refine((data) => data.industry ? data.goal === "industry-inquiry" : data.goal !== "industry-inquiry")

export type ContactFormState = { status: "idle" } | { status: "success"; acknowledged?: true; independent?: true; newlyAccepted?: true; formPixel?: string } | { status: "error"; message: string; unconfirmed?: true; conflict?: true }

function contactIngressUrl(baseUrl: string, requestHeaders: Headers): string {
    const origin = requestHeaders.get("origin")
    if (process.env.NODE_ENV !== "development" || !origin || requestHeaders.get("sec-fetch-site") !== "same-origin") return baseUrl
    const configured = new URL(baseUrl)
    if (configured.protocol !== "http:") return baseUrl
    if (configured.hostname === "localhost") configured.hostname = "127.0.0.1"
    else if (configured.hostname === "127.0.0.1") configured.hostname = "localhost"
    else return baseUrl
    // Next dev may listen on the other loopback spelling. Never derive the port or trust a proxy header.
    return origin === configured.origin ? configured.origin : baseUrl
}

export async function submitContactForm(
    _prevState: ContactFormState | null,
    formData: FormData
): Promise<ContactFormState> {
    const requestHeaders = await headers()
    const baseUrl = getEnv("NEXT_PUBLIC_BASE_URL") || "http://localhost"
    const request = new Request(contactIngressUrl(baseUrl, requestHeaders), { method: "POST", headers: requestHeaders })
    const ingress = await checkLeadIngress(request)
    if (!ingress.ok) {
        logger.warn("Contact ingress rejected", { status: ingress.status })
        return { status: "error", message: ingress.error }
    }
    const raw = {
        _hpt: formData.get("_hpt") ?? undefined,
        goal: formData.get("goal"),
        industry: formData.get("industry") ?? undefined,
        clientType: formData.get("clientType"),
        firstName: formData.get("firstName"),
        lastName: formData.get("lastName"),
        email: formData.get("email"),
        phone: formData.get("phone") ?? undefined,
        message: formData.get("message") ?? undefined,
        locale: formData.get("locale") || "en",
        submissionId: formData.get("submissionId") || undefined,
        privacy: formData.get("privacy"),
    }

    // Honeypot — silent success to avoid tipping off bots
    if (typeof raw._hpt === "string" && raw._hpt.trim().length > 0) {
        logger.info("Contact form honeypot triggered")
        return { status: "success" }
    }

    // Validate
    const parsed = ContactFormSchema.safeParse({
        ...raw,
        privacy: raw.privacy === "true" ? true : undefined,
    })
    if (!parsed.success) {
        logger.warn("Contact form validation failed")
        return { status: "error", message: "Invalid form data." }
    }

    const d = parsed.data
    // ponytail: email-keyed quotas avoid spoofable proxy headers; add an edge challenge if rotating addresses becomes material.
    const rateLimit = await checkLeadContact(d.email)
    if (!rateLimit.ok) {
        logger.warn("Contact quota rejected", { status: rateLimit.status })
        return { status: "error", message: rateLimit.error }
    }

    const goalToService: Record<string, string> = {
        "tax-reduction": "TAX_PLANNING",
        "audit-defense": "TAX_PREPARATION",
        "restructure": "NEW_BUSINESS_FORMATION",
        "partnership": "FRACTIONAL_CFO",
    }

    const payload = {
        version: "1.0",
        eventType: "CONTACT_FORM_SUBMITTED",
        sourcePage: d.industry ? `/${d.locale}/industries/${d.industry}` : `/${d.locale}/contact`,
        leadMagnetType: "GENERAL",
        submittedAt: new Date().toISOString(),
        submissionId: d.submissionId,
        contact: {
            firstName: d.firstName,
            lastName: d.lastName,
            email: d.email.toLowerCase(),
            phone: normalizePhone(d.phone),
        },
        ...(d.industry ? { business: { industry: d.industry === "restaurants" ? "HOSPITALITY" : "CONSTRUCTION" } } : {}),
        intent: {
            ...(!d.industry ? { primaryServiceInterest: goalToService[d.goal] ?? "TAX_PLANNING" } : {}),
            consultationType: "INITIAL_CONSULTATION",
            urgencyLevel: "MEDIUM",
            clientType: d.clientType,
            message: d.message,
        },
        tracking: {},
        meta: {
            locale: d.locale,
            userAgent: undefined,
        },
    }

    try {
        // The Contact API carries these headers directly. Industry server actions
        // pass them as separate fields, never as part of the delivery payload.
        if (d.industry) {
            const grant = formData.get(META_FORM_GRANT_HEADER)
            const token = formData.get(META_ATTEMPT_HEADER)
            const path = formData.get(META_PATH_HEADER)
            request.headers.delete(META_FORM_GRANT_HEADER)
            request.headers.delete(META_ATTEMPT_HEADER)
            request.headers.delete(META_PATH_HEADER)
            if (typeof grant === "string" && /^[\da-f-]{36}\.\d{13}$/.test(grant)) request.headers.set(META_FORM_GRANT_HEADER, grant)
            // A malformed attempt must suppress the legacy pixel too.
            if (token !== null) request.headers.set(META_ATTEMPT_HEADER, typeof token === "string" && z.uuidv4().safeParse(token).success ? token : "")
            if (path === payload.sourcePage) request.headers.set(META_PATH_HEADER, path)
        }
        const attempt = independentAttempt(request, payload.sourcePage)
        const ghl = await forwardToGhl(payload, undefined, d.submissionId, undefined, attempt)
        if (!ghl.ok) {
            logger.error("GHL forward failed for contact form", null, { status: ghl.status })
            return { status: "error", message: "Submission failed. Please try again." }
        }
        const recorded = Boolean(d.submissionId && ghl.headers.get("X-Lead-Receipt"))
        const confirmed = ghl.headers.get("X-Lead-Confirmed") === "1"
        const duplicate = ghl.headers.has("X-Lead-Duplicate")
        const newlyAccepted = recorded && (process.env.META_PUBLIC_FORM_LEADS_ENABLED !== "true" || confirmed) && !duplicate
        logger.info("Contact form submitted", {
            delivery: duplicate ? "duplicate" : !recorded ? "unrecorded" : confirmed ? "confirmed" : "transport-only",
            newlyAccepted,
        })
        if (attempt) {
            return d.industry ? { status: "success" } : { status: "success", acknowledged: true, independent: true }
        }
        if (d.industry) {
            if (newlyAccepted && request.headers.has(META_FORM_GRANT_HEADER)) {
                const formPixel = publicLeadPixel(request)
                if (formPixel) return { status: "success", newlyAccepted: true, formPixel }
            }
            return { status: "success", ...(newlyAccepted && { newlyAccepted: true }) }
        }
        return { status: "success", acknowledged: true, ...(newlyAccepted && { newlyAccepted: true }) }
    } catch (err) {
        const status = leadFailureStatus(err)
        logger.error("Contact form error", err, { status })
        return { status: "error", message: "An unexpected error occurred.", ...(d.industry ? {} : status === 409 ? { conflict: true } : { unconfirmed: true }) }
    }
}
