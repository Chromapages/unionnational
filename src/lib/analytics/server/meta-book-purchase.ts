import "server-only";
import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";
import { z } from "zod";
import { logger } from "@/lib/observability/logger";
import { isCheckoutSessionId, receiptCookieName, receiptMetaSession, receiptSigningSecrets, RECEIPT_TTL_SECONDS, shopOrderHash } from "@/lib/shop/payment-security";
import { getMetaClientConfig } from "../meta-config";
import { META_CONSENT_TTL_MS, META_EXPANSION_COOKIE, META_EXPANSION_GRANT_HEADER } from "../meta-lead-grant";
import { isMetaPublicBook } from "../meta-page-policy";
import { readMetaRequestGrant } from "./meta-request-grant";

const purchaseSchema = z.strictObject({ amount: z.number().int().positive().max(99_999_999), currency: z.literal("USD") });
const paidSchema = purchaseSchema.extend({ paidAt: z.number().int().positive() });

function settings() {
    if (process.env.META_BOOK_PURCHASE_ENABLED !== "true") return null;
    const meta = getMetaClientConfig();
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    return meta?.bookPurchase && url && token ? { meta, url, token } : null;
}

export function readBookPurchaseConsent(request: Request, slugs: readonly string[]) {
    const config = settings();
    if (!config || !slugs.length || !slugs.every(isMetaPublicBook) ||
        request.headers.get("origin") !== config.meta.origin ||
        request.headers.get("sec-fetch-site") !== "same-origin") return;
    const grant = readMetaRequestGrant(request, META_EXPANSION_COOKIE, META_EXPANSION_GRANT_HEADER);
    return grant && purchaseGrant(grant, config.meta.pixelId);
}

function purchaseGrant(grant: string, pixelId: string) {
    return createHash("sha256").update(`unt-book-purchase:v1:${pixelId}:${grant}`).digest("hex");
}

export async function recordVerifiedMetaBookPayment(session: {
    id: string; amount_total: number | null; currency: string | null; livemode: boolean;
}, slugs: readonly string[], paidAt: number) {
    const config = settings();
    if (!config || !isCheckoutSessionId(session.id) || !slugs.length || !slugs.every(isMetaPublicBook) ||
        (process.env.NODE_ENV === "production" && !session.livemode)) return;
    const purchase = paidSchema.safeParse({ amount: session.amount_total, currency: session.currency?.toUpperCase(), paidAt });
    if (!purchase.success) return;
    const redis = new Redis({ url: config.url, token: config.token, retry: false, signal: () => AbortSignal.timeout(1_500) });
    try {
        await redis.set(`meta-book-paid:v1:${shopOrderHash(session.id)}`, purchase.data, { nx: true, ex: RECEIPT_TTL_SECONDS });
    } catch {
        logger.warn("Meta book payment receipt unavailable");
    }
}

export async function claimMetaBookPurchase(request: Request, reference: string, proof: string | undefined) {
    const config = settings();
    if (!config || request.signal.aborted || !receiptCookieName(reference) ||
        request.headers.get("origin") !== config.meta.origin || request.headers.get("sec-fetch-site") !== "same-origin") return null;
    const grant = readMetaRequestGrant(request, META_EXPANSION_COOKIE, META_EXPANSION_GRANT_HEADER);
    if (!grant) return null;
    const session = receiptMetaSession(proof, reference, receiptSigningSecrets(), purchaseGrant(grant, config.meta.pixelId));
    if (!session) return null;
    const redis = new Redis({
        url: config.url, token: config.token, retry: false,
        signal: () => AbortSignal.any([request.signal, AbortSignal.timeout(1_500)]),
    });
    const order = shopOrderHash(session);
    try {
        const paid = await redis.get(`meta-book-paid:v1:${order}`);
        if (paid === null) return "pending";
        const purchase = paidSchema.safeParse(paid);
        const grantedAt = Number(grant.split(".")[1]) - META_CONSENT_TTL_MS;
        if (!purchase.success || purchase.data.paidAt < Math.floor(grantedAt / 1_000) || request.signal.aborted) return null;
        const claimed = await redis.set(`meta-book-claimed:v1:${order}`, 1, { nx: true, ex: RECEIPT_TTL_SECONDS });
        return claimed === "OK" && !request.signal.aborted ? { amount: purchase.data.amount, currency: purchase.data.currency } : null;
    } catch {
        logger.warn("Meta book purchase claim unavailable");
        return null;
    }
}
