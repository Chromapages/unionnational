import { createHmac } from "node:crypto";
import type Stripe from "stripe";
import { CONSTRUCTION_BLUEPRINT_SLUG, SCORP_PLAYBOOK_SLUG } from "./commerce";
import type { CheckoutMetadataItem } from "./order-metadata";
import { shopOrderHash } from "./payment-security";

export function validPrintOwner(value: unknown): value is string {
    return typeof value === "string" && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(value);
}

export function bundleBuyerHash(email: string, endpointSecret: string) {
    return createHmac("sha256", endpointSecret).update(email.trim().toLowerCase()).digest("hex");
}

// The signed quote survives a later price change or a purchase gate being closed.
// Only call after validating the signature and checking Stripe's full line list.
export function verifiedBundleOrder(
    session: Stripe.Checkout.Session, items: CheckoutMetadataItem[], lines: Stripe.ApiList<Stripe.LineItem>,
    eventLive: boolean, endpointSecret: string,
) {
    const [item] = items;
    const [line] = lines.data;
    const price = line?.price;
    const shipping = session.collected_information?.shipping_details;
    const address = shipping?.address;
    const email = session.customer_details?.email?.trim();
    const totals = session.total_details;
    if (items.length !== 1 || lines.has_more || lines.data.length !== 1
        || !item || item.policy !== "bundle-flat5-v1" || !validPrintOwner(item.owner)
        || (item.s !== CONSTRUCTION_BLUEPRINT_SLUG && item.s !== SCORP_PLAYBOOK_SLUG)
        || !item.e || !item.p || item.ce !== item.e || item.t !== "bundle" || item.f !== "bundle"
        || item.q !== 1 || item.sh !== true || item.unit !== 2900 || item.ship !== 500
        || (item.lang !== "en" && item.lang !== "es") || session.locale !== item.lang
        || (item.editionLang !== "en" && item.editionLang !== "es")
        || typeof item.sp !== "string" || !/^prod_[A-Za-z0-9]+$/.test(item.sp)
        || session.mode !== "payment" || session.status !== "complete" || session.payment_status !== "paid"
        || typeof eventLive !== "boolean" || session.livemode !== eventLive || !session.id.startsWith(eventLive ? "cs_live_" : "cs_test_")
        || !price || price.id !== item.pr || price.livemode !== eventLive || price.type !== "one_time"
        || (typeof price.product === "string" ? price.product : price.product?.id) !== item.sp
        || price.currency !== "usd" || price.unit_amount !== item.unit || price.tax_behavior !== "exclusive"
        || line.quantity !== 1 || line.amount_subtotal !== item.unit || line.currency !== "usd"
        || session.currency !== "usd" || session.amount_subtotal !== item.unit
        || session.automatic_tax?.status !== "complete" || !session.automatic_tax.enabled
        || !totals || totals.amount_discount !== 0 || !Number.isSafeInteger(totals.amount_tax) || totals.amount_tax < 0
        || session.shipping_cost?.amount_subtotal !== item.ship
        || session.amount_total !== item.unit + item.ship + totals.amount_tax
        || !email || !shipping?.name?.trim() || !address?.line1?.trim() || !address.city?.trim()
        || !address.state?.trim() || !address.postal_code?.trim()
        || (address.country !== "US" && address.country !== "CA")) return null;

    return {
        paidVerified: true, bookSlug: item.s, editionId: item.e, language: item.editionLang, checkoutLocale: item.lang,
        buyerHash: bundleBuyerHash(email, endpointSecret), digitalFormats: ["pdf", "audio"],
        unitCents: item.unit, shippingCents: item.ship, taxCents: totals.amount_tax,
        totalCents: session.amount_total, currency: session.currency,
        printTaskId: `print_${shopOrderHash(session.id)}`, printOwner: item.owner, printQuantity: 1,
    };
}
