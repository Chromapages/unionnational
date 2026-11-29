/** Checkout request and canonical catalog shapes. */
import type { FulfillmentType } from "@/lib/shop/types";

export interface CheckoutCartItemPayload {
    productId: string;
    editionId?: string;
    slug: string;
    quantity: number;
    expectedUnitAmount?: number;
}

export interface ProductCheckoutRecord {
    _id: string;
    title: string;
    slug: string;
    editions?: Array<{
        _key?: string;
        name: string;
        price: number;
        format?: string;
        language?: string;
        stripePriceId?: string;
        stripeProductId?: string;
    }>;
}

export interface ResolvedCheckoutItem {
    productId: string;
    slug: string;
    title: string;
    editionId?: string;
    editionName?: string;
    format?: string;
    fulfillmentType: FulfillmentType;
    requiresShipping: boolean;
    stripePriceId: string;
    expectedAmount: number;
    stripeProductId?: string;
    quantity: number;
}

export const CHECKOUT_PRODUCTS_QUERY = `
  *[_type == "product" && slug.current in $slugs && !(_id in path("drafts.**"))]{
    _id,
    "title": coalesce(title[$locale], title.en, string(title)),
    "slug": slug.current,
    editions[]{
      _key,
      "name": coalesce(name[$locale], name.en, string(name)),
      price,
      format,
      language,
      stripePriceId,
      stripeProductId
    },
  }
`;


export function validateCartItem(
    item: unknown
): item is CheckoutCartItemPayload {
    if (!item || typeof item !== "object") return false;
    const i = item as Record<string, unknown>;
    return (
        typeof i.slug === "string" &&
        typeof i.productId === "string" &&
        Number.isInteger(i.quantity) &&
        (i.quantity as number) >= 1 &&
        (i.quantity as number) <= 99
    );
}

