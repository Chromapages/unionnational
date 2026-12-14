import type { FulfillmentType, ProductEdition } from "@/lib/shop/types";
import { extractString } from "@/lib/utils";

export interface CommerceEditionLike {
    id?: string;
    _key?: string;
    name?: unknown;
    format?: unknown;
    price?: number;
    stripePriceId?: string;
}

export const CONSTRUCTION_BLUEPRINT_SLUG = "the-money-making-blueprint-for-construction-companies";
export const SCORP_PLAYBOOK_SLUG = "the-s-corp-playbook";
export const BOOK_BUNDLE_PRICE = 29;
export const CONSTRUCTION_BLUEPRINT_PRICE = BOOK_BUNDLE_PRICE;
export const BOOK_BUNDLE_SHIPPING = 5;

export function publicBookBundlePrice(product: { format?: string | null; price?: number | null }) {
    const { format, price } = product;
    if (format === "bundle" && typeof price === "number" && Number.isFinite(price) && price > 0) return price;
}

export const storefrontBookCopyKeys: Record<string, string> = {
    "the-s-corp-playbook": "scorp", "the-3m-s-to-freedom": "growth",
    "the-proactive-cfo-solution": "cfo", "the-retirement-crisis-in-america": "retirement",
    [CONSTRUCTION_BLUEPRINT_SLUG]: "construction",
    "the-restaurant-profit-blueprint": "restaurant", "why-the-rich-dont-pay-taxes": "realEstate",
};

export function hasPublishedProductDescription(description: unknown): description is string {
    return typeof description === "string" && !!description.trim()
        && !/^(?:description(?:\s+is)?\s+coming\s+soon|coming\s+soon|descripci[oó]n\s+(?:pr[oó]ximamente|pendiente))[.!\s]*$/i.test(description.trim());
}

export function formatProductPrice(price: number) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: Number.isInteger(price) ? 0 : 2, maximumFractionDigits: 2 }).format(price);
}

export function getDefaultProductEdition<T extends ProductEdition>(editions: T[]) {
    const valid = editions.filter(edition => typeof edition.price === "number" && Number.isFinite(edition.price) && edition.price >= 0);
    return valid.find(edition => classifyFulfillment(edition.format, edition.name) === "digital" && /pdf/i.test(safeLower(edition.name) + " " + safeLower(edition.description))) || valid[0];
}

export const safeLower = (value: unknown): string => {
    if (typeof value === "string") return value.toLowerCase().trim();
    if (value && typeof value === "object" && !Array.isArray(value)) {
        return extractString(value, "en", "").toLowerCase().trim();
    }
    return "";
};

function normalizeText(value: unknown) {
    return safeLower(value);
}

export function normalizeEditionId(productId: string, edition: CommerceEditionLike) {
    if (edition._key) return edition._key;
    if (edition.id) return edition.id;

    const normalizedName = (normalizeText(edition.name) || normalizeText(edition.format) || "default")
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    return `${productId}-${normalizedName || "default"}`;
}

export function canonicalBookFormat(format: unknown) {
    switch (safeLower(format)) {
        case "digital": case "pdf": case "ebook": case "e-book": return "digital";
        case "physical": case "print": case "hardcover": return "physical";
        case "audio": case "audiobook": return "audio";
        case "bundle": return "bundle";
        default: return undefined;
    }
}

export function classifyFulfillment(format?: unknown, name?: unknown): FulfillmentType {
    const canonical = canonicalBookFormat(format);
    if (canonical) return canonical;
    if (safeLower(format) === "service") return "service";
    const nameText = safeLower(name);
    const formatText = safeLower(format);
    const text = `${formatText} ${nameText}`;

    if (nameText.includes("bundle")) return "bundle";
    if (nameText.includes("audio")) return "audio";
    if (nameText.includes("digital") || nameText.includes("pdf") || nameText.includes("ebook") || nameText.includes("e-book")) return "digital";
    if (nameText.includes("hardcover") || nameText.includes("physical") || nameText.includes("print")) return "physical";

    const hasDigital = text.includes("digital") || text.includes("pdf") || text.includes("ebook") || text.includes("e-book");
    const hasAudio = text.includes("audio");
    const hasPhysical = text.includes("hardcover") || text.includes("physical") || text.includes("print") || text.includes("shipping");

    if ((hasDigital || hasAudio) && hasPhysical) return "bundle";
    if (hasPhysical) return "physical";
    if (hasAudio) return "audio";
    if (hasDigital) return "digital";

    return "unknown";
}

export function requiresShippingForFulfillment(fulfillmentType: FulfillmentType) {
    return fulfillmentType === "physical" || fulfillmentType === "bundle";
}

export function isServiceFulfillment(fulfillmentType?: FulfillmentType) {
    return fulfillmentType === "service";
}

export function normalizeProductEdition(productId: string, edition: ProductEdition): ProductEdition & {
    id: string;
    fulfillmentType: FulfillmentType;
    requiresShipping: boolean;
} {
    const fulfillmentType = classifyFulfillment(edition.format, edition.name);

    return {
        ...edition,
        id: normalizeEditionId(productId, edition),
        fulfillmentType,
        requiresShipping: requiresShippingForFulfillment(fulfillmentType),
    };
}

export function compactJson(value: unknown, maxLength = 500) {
    const json = JSON.stringify(value);
    return json.length > maxLength ? json.slice(0, maxLength) : json;
}
