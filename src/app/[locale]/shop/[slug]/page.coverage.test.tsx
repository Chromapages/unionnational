import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ live: vi.fn(), hero: vi.fn(), cards: vi.fn(), overview: vi.fn(), image: vi.fn(), copy: "Approved translated description" }));
vi.mock("@/sanity/lib/live", () => ({ sanityFetch: mocks.live }));
vi.mock("@/sanity/lib/image", () => ({ urlFor: (...args: unknown[]) => { mocks.image(...args); const image = { width: () => image, height: () => image, url: () => "https://cdn.example.test/social.png" }; return image; } }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("next-intl/server", () => ({ getTranslations: async ({ namespace }: { namespace: string }) => (key: string) => namespace === "Shop.Desktop" && key.endsWith(".description") ? mocks.copy : `${namespace}.${key}` }));
vi.mock("@/components/layout/HeaderWrapper", () => ({ HeaderWrapper: () => <header /> }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => <footer /> }));
vi.mock("@/components/shop/ProductHero", () => ({ ProductHero: (props: unknown) => { mocks.hero(props); return <h1>Hero</h1>; } }));
vi.mock("@/components/shop/ProductCard", () => ({ ProductCard: (props: { title: string }) => { mocks.cards(props); return <h3>{props.title}</h3>; } }));
vi.mock("@/components/shop/BookOverview", () => ({ BookOverview: (props: unknown) => { mocks.overview(props); return <section />; } }));
vi.mock("@/lib/config/env", () => ({ getEnv: (key: string) => process.env[key], publicEnv: { sanityDataset: "production" } }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a> }));
import Page, { generateMetadata } from "./page";
const params = (slug = "other-book", locale = "en") => ({ params: Promise.resolve({ slug, locale }) });
const product = { _id: "fixture-book", title: "Published fixture", slug: "other-book", shortDescription: "Approved CMS description", price: 49, format: "physical", shopDescriptions: { en: "Approved", es: "Guía publicada" } };
beforeEach(() => { vi.clearAllMocks(); mocks.copy = "Approved translated description"; mocks.live.mockResolvedValue({ data: product }); });
afterEach(() => vi.unstubAllEnvs());
function approve(slug: string) {
    for (const [key, value] of Object.entries({
        STRIPE_SECRET_KEY: "fixture", STRIPE_WEBHOOK_SECRET: "fixture",
        SHOP_RECEIPT_SIGNING_SECRET: "fixture-only-distinct-receipt-signing-secret",
        SHOP_PAYMENTS_ENABLED: "true", SANITY_PAYMENT_PROJECT_ID: "private-fixture",
        SANITY_PAYMENT_DATASET: "fixture-payments", SANITY_PAYMENT_AUTH_TOKEN: "fixture",
        SANITY_PAYMENT_PRIVATE_CONFIRMED: "true", SANITY_PAYMENT_MIGRATION_CONFIRMED: "true",
        GHL_SHOP_PURCHASE_WEBHOOK_URL: "https://receiver.example.test/order", GHL_SHOP_FULFILLMENT_ALLOWED_HOSTS: "receiver.example.test",
        GHL_SHOP_FULFILLMENT_CONTRACT_CONFIRMED: "true", GHL_SHOP_FULFILLMENT_SECRET: "fixture-only-32-character-minimum-secret",
        SHOP_VERIFIED_OFFERS: JSON.stringify([
            { slug, editionId: "pdf", format: "digital", language: "en", unitAmount: 1900, stripeProductId: "prod_Pdf", stripePriceId: "price_Pdf" },
            { slug, editionId: "bundle", format: "bundle", shipping: "included-us-ca", language: "en", unitAmount: 2900, stripeProductId: "prod_Fixture", stripePriceId: "price_Fixture" },
        ]),
    })) vi.stubEnv(key, value);
}
const pdf = { _key: "pdf", name: "Digital PDF", format: "digital", language: "en", price: 19, stripeProductId: "prod_Pdf", stripePriceId: "price_Pdf" };
const bundle = { _key: "bundle", name: "Complete Bundle", format: "bundle", language: "en", price: 29, stripeProductId: "prod_Fixture", stripePriceId: "price_Fixture" };

describe("published product route contracts", () => {
    it.each(["en", "es"])("resolves a newly published slug at request time in %s", async locale => {
        renderToStaticMarkup(await Page(params("newly-published-book", locale)));
        expect(mocks.live).toHaveBeenCalledWith(expect.objectContaining({ params: { slug: "newly-published-book", locale } }));
        expect(mocks.hero).toHaveBeenCalledWith(expect.objectContaining({ title: product.title }));
    });
    it.each([null, { ...product, shortDescription: "Coming soon" }, { ...product, shortDescription: "" }])("rejects unavailable requested products %j", async data => {
        mocks.live.mockResolvedValue({ data });
        expect(await generateMetadata(params())).toEqual({ robots: { index: false, follow: false } });
        await expect(Page(params())).rejects.toThrow("NOT_FOUND");
    });
    it("uses requested locale, approved social assets and explicit noindex metadata", async () => {
        mocks.live.mockResolvedValue({ data: { ...product, seo: { noIndex: true, openGraphImage: { _ref: "fixture-image" } }, shopDescriptions: { en: "Coming soon", es: "Guía publicada" } } });
        const metadata = await generateMetadata(params("other-book", "es"));
        expect(metadata.robots).toEqual({ index: false, follow: false });
        expect(metadata.alternates?.languages).toEqual({ es: "https://unionnationaltax.com/es/shop/other-book" });
        expect(metadata.openGraph).toMatchObject({ description: product.shortDescription, images: ["https://cdn.example.test/social.png"] });
        expect(mocks.image).toHaveBeenCalledWith({ _ref: "fixture-image" });
        expect(mocks.live).toHaveBeenCalledWith(expect.objectContaining({ params: { slug: "other-book", locale: "es" } }));
    });
    it("falls back to approved CMS copy when known-book translation is unavailable", async () => {
        mocks.copy = "Coming soon";
        mocks.live.mockResolvedValue({ data: { ...product, imageUrl: "https://cdn.example.test/book.png" } });
        const metadata = await generateMetadata(params("the-s-corp-playbook"));
        expect(metadata.description).toBe(product.shortDescription);
        expect(metadata.twitter).toMatchObject({ images: ["https://cdn.example.test/book.png"] });
        const html = renderToStaticMarkup(await Page(params("the-s-corp-playbook")));
        expect(html).toContain("Shop.ProductPage.applyHelp");
        expect(mocks.hero).toHaveBeenCalledWith(expect.objectContaining({ subtitle: product.shortDescription, samplePages: [] }));
    });
    it("uses approved translated known-book copy without fabricating an image", async () => {
        const metadata = await generateMetadata(params("the-s-corp-playbook"));
        expect(metadata.description).toBe(mocks.copy);
        expect(metadata.openGraph).toMatchObject({ images: undefined });
        renderToStaticMarkup(await Page(params("the-s-corp-playbook")));
        expect(mocks.hero).toHaveBeenCalledWith(expect.objectContaining({ category: "Shop.Desktop.books.scorp.category", subtitle: mocks.copy }));
    });
    it("deduplicates related books and shows only a public bundle price", async () => {
        const slug = "the-s-corp-playbook";
        approve(slug);
        const related = { _id: "related", title: "Valid related", slug, shortDescription: "Valid related description", price: 29, format: "bundle", editions: [pdf, bundle] };
        mocks.live.mockResolvedValue({ data: { ...product, relatedProducts: [null, { ...related, _id: product._id }, { ...related, _id: "badslug", slug: "undefined" }, { ...related, _id: "badcopy", shortDescription: "Coming soon" }, { ...related, _id: "invalidslug", slug: "/outside" }, related, related, { ...related, _id: "second", title: "Second related", slug: "other-related", format: "digital", editions: [pdf] }, { ...related, _id: "third" }] } });
        const html = renderToStaticMarkup(await Page(params()));
        expect(html).toContain("Valid related");
        expect(html).toContain("Second related");
        expect(mocks.cards).toHaveBeenCalledTimes(2);
        expect(mocks.cards.mock.calls[0][0]).toMatchObject({ bundlePrice: 29, layout: "related", category: "Shop.Desktop.books.scorp.category" });
        expect(mocks.cards.mock.calls[1][0]).toMatchObject({ bundlePrice: undefined, shortDescription: "Valid related description" });
    });
    it("publishes only approved bundle offers and escapes structured-data markup", async () => {
        const slug = "the-3m-s-to-freedom";
        approve(slug);
        const editions = [{ name: "Hardcover", format: "physical", price: 49 }, pdf, bundle, { name: "Invalid", format: "digital", price: NaN }];
        mocks.live.mockResolvedValue({ data: { ...product, slug, title: "Safe </script> title", editions, samplePages: [{ url: "/fixture.png" }], videoUrl: "https://video.example.test/watch", author: { name: "Approved author" } } });
        const html = renderToStaticMarkup(await Page(params(slug, "es")));
        const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
        expect(json).not.toContain("</script>");
        expect(JSON.parse(json!).offers).toEqual([expect.objectContaining({ url: `https://unionnationaltax.com/es/shop/${slug}`, price: 29 })]);
        expect(mocks.overview).toHaveBeenCalledWith(expect.objectContaining({ growthGuide: true, summaryBullets: ["Shop.ProductPage.growthBullets.0", "Shop.ProductPage.growthBullets.1", "Shop.ProductPage.growthBullets.2"] }));
        expect(mocks.hero).toHaveBeenCalledWith(expect.objectContaining({ editions: [expect.objectContaining({ id: "bundle", language: "en" })], author: { name: "Approved author" }, videoUrl: "https://video.example.test/watch" }));
    });
});
