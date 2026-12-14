import { defineField, defineType } from "sanity";

export const stripeWebhookIdempotency = defineType({
    name: "stripeWebhookIdempotency",
    title: "Shop Fulfillment Recovery",
    type: "document",
    fields: [
        defineField({
            name: "status", title: "Status", type: "string", readOnly: true,
            description: "pending_review means delivery may already have happened. Look up the Stripe event, then reconcile with GHL before any replay.",
        }),
        defineField({ name: "stripeEventId", title: "Latest Stripe Event ID", type: "string", readOnly: true }),
        defineField({ name: "paidVerified", type: "boolean", readOnly: true }),
        defineField({ name: "bookSlug", type: "string", readOnly: true }),
        defineField({ name: "editionId", type: "string", readOnly: true }),
        defineField({ name: "language", type: "string", readOnly: true }),
        defineField({ name: "checkoutLocale", type: "string", readOnly: true }),
        defineField({ name: "printTaskId", type: "string", readOnly: true }),
        defineField({ name: "printOwner", type: "string", readOnly: true }),
        defineField({ name: "printQuantity", type: "number", readOnly: true }),
        defineField({ name: "unitCents", type: "number", readOnly: true }),
        defineField({ name: "shippingCents", type: "number", readOnly: true }),
        defineField({ name: "taxCents", type: "number", readOnly: true }),
        defineField({ name: "totalCents", type: "number", readOnly: true }),
        defineField({ name: "currency", type: "string", readOnly: true }),
        defineField({ name: "buyerHash", type: "string", readOnly: true, hidden: true }),
        defineField({ name: "quoteSignature", type: "string", readOnly: true, hidden: true }),
        defineField({ name: "digitalFormats", type: "array", of: [{ type: "string" }], readOnly: true }),
        defineField({ name: "attempt", title: "Delivery Attempts", type: "number", readOnly: true }),
        defineField({ name: "lastError", title: "Last Error Code", type: "string", readOnly: true }),
        defineField({ name: "lastErrorAt", title: "Last Error At", type: "datetime", readOnly: true }),
        defineField({ name: "updatedAt", title: "Updated At", type: "datetime", readOnly: true }),
        defineField({ name: "processedAt", title: "Delivered At", type: "datetime", readOnly: true }),
    ],
    preview: {
        select: { title: "status", subtitle: "stripeEventId" },
        prepare: ({ title, subtitle }) => ({ title: title || "unknown", subtitle: subtitle || "Legacy event record" }),
    },
});
