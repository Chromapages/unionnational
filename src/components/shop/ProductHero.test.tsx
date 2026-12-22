import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import messages from "@/messages/en.json";
import spanishMessages from "@/messages/es.json";
import { ProductHero } from "./ProductHero";

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/components/ui/VideoEmbed", () => ({ default: () => null }));
vi.mock("@/components/ui/StickyBuyBar", () => ({ StickyBuyBar: () => null }));
vi.mock("./ProductOfferSelector", () => ({ ProductOfferSelector: () => null }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/store/useCartStore", () => ({ useCartStore: (select: (state: object) => unknown) => select({ addItem: vi.fn(), setIsOpen: vi.fn() }) }));

it("shows three relevant highlights on every book, with a safe fallback", () => {
    const cases = {
        "the-3m-s-to-freedom": "Growth framework",
        "the-s-corp-playbook": "Entity structure",
        "the-proactive-cfo-solution": "Cash flow",
        "the-retirement-crisis-in-america": "Retirement income",
        "the-money-making-blueprint-for-construction-companies": "Job costing",
        "the-restaurant-profit-blueprint": "Operations",
        "why-the-rich-dont-pay-taxes": "Book overview",
        "another-published-book": "Book overview",
    };
    for (const [slug, expected] of Object.entries(cases)) {
        const html = renderToStaticMarkup(<NextIntlClientProvider locale="en" timeZone="America/Denver" messages={messages}>
            <ProductHero id="book" slug={slug} title="Existing book" subtitle="Existing description" image="" editions={null} samplePages={null} />
        </NextIntlClientProvider>);
        const strip = html.match(/<ul data-book-highlights[\s\S]*?<\/ul>/)?.[0] || "";
        expect((strip.match(/<li\b/g) || []).length).toBe(3);
        expect(strip).toContain(expected);
        if (slug !== "the-3m-s-to-freedom") expect(strip).not.toContain("Growth framework");
    }
});

it.each(["en", "es"] as const)("uses manuscript topic callouts for construction in %s", locale => {
    const translated = locale === "es" ? spanishMessages : messages;
    const html = renderToStaticMarkup(<NextIntlClientProvider locale={locale} timeZone="America/Denver" messages={translated}>
        <ProductHero id="book" slug="the-money-making-blueprint-for-construction-companies" title="Existing book" subtitle={translated.Shop.Desktop.books.construction.description} image="" />
    </NextIntlClientProvider>);
    const strip = html.match(/<ul data-book-highlights[\s\S]*?<\/ul>/)?.[0] || "";
    expect((strip.match(/<li\b/g) || []).length).toBe(3);
    for (const highlight of translated.Shop.ProductPage.bookHighlights.construction) {
        expect(strip).toContain(highlight.title);
        expect(strip).toContain(highlight.body);
    }
    expect(strip).not.toMatch(/depreciation|depreciación|Tax planning|Planificación fiscal/);
    const text = new DOMParser().parseFromString(html, "text/html").body.textContent;
    expect(text).toContain(translated.Shop.Bundle.contents);
    expect(text).not.toContain(translated.ConstructionBlueprint.offerUnavailable);
    expect(text).not.toContain("$27");
    expect(html).not.toContain("product-add-to-cart");
});

it.each(["en", "es"] as const)("shows the full checkout amount on both bundle offers in %s", locale => {
    const translated = locale === "es" ? spanishMessages : messages;
    for (const slug of ["the-s-corp-playbook", "the-money-making-blueprint-for-construction-companies"]) {
        const html = renderToStaticMarkup(<NextIntlClientProvider locale={locale} timeZone="America/Denver" messages={translated}>
            <ProductHero id="book" slug={slug} title="Book" subtitle="Description" image="" />
        </NextIntlClientProvider>);
        const document = new DOMParser().parseFromString(html, "text/html");
        const offer = document.querySelector("#product-purchase")!;
        expect(offer.textContent).toContain("$29");
        expect(offer.textContent).toContain("$5");
        const checkout = slug === "the-s-corp-playbook" ? "s-corp-playbook-checkout" : "blueprint-checkout";
        expect(offer.querySelector("a")?.href).toBe("https://unionnationaltaxsolution.com/" + checkout);
        expect(offer.querySelector("a")?.textContent).toContain(translated.ConstructionBlueprint.offerBuy.replace("{price}", "34"));
    }
});

it.each(["en", "es"] as const)("links print and PDF titles to English checkout in %s", locale => {
    const translated = locale === "es" ? spanishMessages : messages;
    for (const [slug, path] of [
        ["the-3m-s-to-freedom", "3ms-to-freedom-checkout"],
        ["the-proactive-cfo-solution", "proactive-cfo-checkout"],
        ["the-restaurant-profit-blueprint", "restaurant-profit-checkout"],
        ["why-the-rich-dont-pay-taxes", "why-the-rich-checkout"],
    ] as const) {
        const html = renderToStaticMarkup(<NextIntlClientProvider locale={locale} timeZone="America/Denver" messages={translated}>
            <ProductHero id="book" slug={slug} title="Book" subtitle="Description" image="" />
        </NextIntlClientProvider>);
        const offer = new DOMParser().parseFromString(html, "text/html").querySelector("#product-purchase")!;
        expect(offer.textContent).toContain("$19");
        expect(offer.textContent).toContain("$5");
        expect(offer.textContent).toContain(translated.Shop.Bundle.printContents);
        expect(offer.textContent).not.toMatch(/audio/i);
        const link = offer.querySelector("a");
        expect(link?.getAttribute("href")).toBe(`https://unionnationaltaxsolution.com/${path}`);
        expect(link?.textContent).toContain("$24");
        expect(link?.textContent?.includes("Pago en inglés")).toBe(locale === "es");
    }
});
