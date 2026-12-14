import { Readable } from "node:stream";
import type { NextRequest } from "next/server";
import { getStripe } from "@/lib/stripe";
import { checkRateLimit } from "@/lib/security/rate-limiter";
import { openBundleAsset } from "@/lib/shop/bundle-assets";
import { verifiedBundleOrder } from "@/lib/shop/bundle-order";
import { validOrderMetadataSignature, verifiedOrderItems } from "@/lib/shop/fulfillment";
import { getPaymentStorage } from "@/lib/shop/payment-storage";
import { readWebhookBody, receiptCookieName, receiptSessionWithSecrets, shopOrderHash } from "@/lib/shop/payment-security";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin" };
const unavailable = () => new Response("Download unavailable. Return to your receipt and retry. / Descarga no disponible. Vuelve al recibo e intenta de nuevo.", { status: 404, headers });

// Purchase gates must not strand a paid buyer. Recheck the private entitlement and charge on every request.
export async function POST(request: NextRequest) {
    try {
        const secret = process.env.STRIPE_WEBHOOK_SECRET;
        if (!secret || request.headers.get("sec-fetch-site") !== "same-origin" ||
            !request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return unavailable();
        const data = new URLSearchParams((await readWebhookBody(request, 512)).toString());
        const format = data.get("format");
        const reference = data.get("receipt");
        const name = receiptCookieName(reference);
        if (!name || (format !== "pdf" && format !== "audio")) return unavailable();
        const id = receiptSessionWithSecrets(request.cookies.get(name)?.value, reference);
        if (!id || !(await checkRateLimit("book-download:" + shopOrderHash(id), 12, 60_000)).success) return unavailable();
        const record = await getPaymentStorage().getDocument("stripeWebhookIdempotency." + shopOrderHash(id));
        if (record?.paidVerified !== true || record.revokedAt || !Array.isArray(record.digitalFormats)
            || !record.digitalFormats.includes(format)) return unavailable();
        const stripe = getStripe();
        const session = await stripe.checkout.sessions.retrieve(id, { expand: ["line_items", "payment_intent.latest_charge"] });
        const intent = session.payment_intent;
        if (session.id !== id || !session.line_items || session.metadata?.order_source !== "unt_bookstore"
            || !validOrderMetadataSignature(session.metadata, secret) || !intent || typeof intent === "string"
            || intent.status !== "succeeded") return unavailable();
        const charge = intent.latest_charge;
        if (!charge || typeof charge === "string" || !charge.paid || !charge.captured || charge.refunded ||
            charge.disputed || charge.amount_refunded !== 0 || charge.amount_captured !== session.amount_total ||
            charge.currency !== "usd") return unavailable();
        const items = verifiedOrderItems(session.metadata, session.line_items, session.currency);
        const order = items && verifiedBundleOrder(session, items, session.line_items, id.startsWith("cs_live_"), secret);
        if (!order || record.quoteSignature !== session.metadata.items_signature || order.bookSlug !== record.bookSlug || order.editionId !== record.editionId ||
            order.language !== record.language || order.buyerHash !== record.buyerHash ||
            order.totalCents !== record.totalCents || !order.digitalFormats.includes(format)) return unavailable();
        const { file, size } = await openBundleAsset(order.bookSlug, order.editionId, order.language, format);
        const stream = file.createReadStream({ autoClose: true });
        return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, { headers: {
            ...headers, "Content-Type": format === "pdf" ? "application/pdf" : "audio/mpeg",
            "Content-Length": String(size),
            "Content-Disposition": format === "pdf" ? 'attachment; filename="book.pdf"' : 'attachment; filename="book.mp3"',
        } });
    } catch { return unavailable(); }
}
