import { NextRequest } from "next/server";
import { claimMetaBookPurchase } from "@/lib/analytics/server/meta-book-purchase";
import { readWebhookBody, receiptCookieName } from "@/lib/shop/payment-security";
import { paymentsEnabled } from "@/lib/shop/payments-enabled.mjs";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
    if (!paymentsEnabled() || process.env.META_BOOK_PURCHASE_ENABLED !== "true") return new Response(null, { status: 204, headers });
    let reference: string;
    try {
        reference = JSON.parse((await readWebhookBody(request, 256, 1_000)).toString("utf8"));
    } catch {
        return new Response(null, { status: 400, headers });
    }
    const name = receiptCookieName(reference);
    if (!name) return new Response(null, { status: 400, headers });
    const receipt = await claimMetaBookPurchase(request, reference, request.cookies.get(name)?.value);
    if (receipt === "pending") return new Response(null, { status: 202, headers });
    if (!receipt) return new Response(null, { status: 204, headers });
    return Response.json(receipt, { headers });
}
