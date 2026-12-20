import { BOOK_BUNDLE_PRICE, CONSTRUCTION_BLUEPRINT_SLUG, SCORP_PLAYBOOK_SLUG } from "./commerce";

type BookOffer = { price: number; audio: boolean; checkout?: string };
const printAndPdf = { price: 19, audio: false };

// Only client-supplied links belong here. The local Stripe cart is a separate channel.
const offers = new Map<string, BookOffer>([
    [SCORP_PLAYBOOK_SLUG, { price: BOOK_BUNDLE_PRICE, audio: true, checkout: "https://unionnationaltaxsolution.com/s-corp-playbook-checkout" }],
    [CONSTRUCTION_BLUEPRINT_SLUG, { price: BOOK_BUNDLE_PRICE, audio: true, checkout: "https://unionnationaltaxsolution.com/blueprint-checkout" }],
    ["the-3m-s-to-freedom", printAndPdf],
    ["the-proactive-cfo-solution", printAndPdf],
    ["the-restaurant-profit-blueprint", printAndPdf],
    ["why-the-rich-dont-pay-taxes", printAndPdf],
]);

export function storefrontOffer(slug: string) {
    return offers.get(slug);
}

export function storefrontTitle(book: { slug: string; title: string }) {
    return book.slug === "why-the-rich-dont-pay-taxes"
        ? "Why the Rich Don’t Pay Taxes — And Why Real Estate Is the Reason"
        : book.title;
}

export function storefrontCover(slug: string) {
    if (slug === SCORP_PLAYBOOK_SLUG) return "/images/scorp-playbook.jpg";
    if (slug === "why-the-rich-dont-pay-taxes") return "/images/why-the-rich.png";
}
