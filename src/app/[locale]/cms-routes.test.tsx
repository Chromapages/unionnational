import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BookPage, { generateMetadata as bookMetadata } from "./books/[slug]/page";
import LegalPage, { generateMetadata as legalMetadata } from "./legal/[slug]/page";
import ServicePage, { generateMetadata as serviceMetadata } from "./services/[slug]/page";
import ResourcesPage, { generateMetadata as resourcesMetadata } from "./resources/page";
import TeamPage, { generateMetadata as teamMetadata } from "./team/page";
import ShopPage, { generateMetadata as shopMetadata } from "./shop/page";
import {
    ABOUT_PAGE_QUERY, ALL_PRODUCTS_QUERY, FOUNDER_QUERY, RESOURCES_BLOG_POSTS_QUERY, RESOURCES_PAGE_QUERY,
    RESOURCES_PLAYBOOKS_QUERY, SHOP_PAGE_QUERY, SITE_SETTINGS_QUERY, TEAM_MEMBERS_QUERY,
} from "@/sanity/lib/queries";
import { CONSTRUCTION_BLUEPRINT_SLUG } from "@/lib/shop/commerce";

const mocks = vi.hoisted(() => ({
    fetch: vi.fn(), book: vi.fn(), legal: vi.fn(), service: vi.fn(), metadata: vi.fn(),
    resources: vi.fn(), team: vi.fn(), founder: vi.fn(), shop: vi.fn(), legalPages: vi.fn(),
}));
vi.mock("@/sanity/lib/live", () => ({ sanityFetch: mocks.fetch }));
vi.mock("@/sanity/lib/image", () => ({ urlFor: () => { const builder = { width: () => builder, height: () => builder, url: () => "https://cdn.example.test/social.png" }; return builder; } }));
vi.mock("next-intl/server", () => ({
    getTranslations: async ({ locale, namespace }: { locale: string; namespace: string }) =>
        (key: string, values?: Record<string, string>) => `${locale}.${namespace}.${key}${values ? `:${Object.values(values).join("|")}` : ""}`,
}));
vi.mock("next/navigation", () => ({
    notFound: () => { throw new Error("NOT_FOUND"); },
    permanentRedirect: (url: string) => { throw new Error(`REDIRECT:${url}`); },
}));
vi.mock("@/components/layout/HeaderWrapper", () => ({ HeaderWrapper: () => <header /> }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => <footer />, getCachedLegalPages: mocks.legalPages }));
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/books/BookLandingClient", () => ({ default: (props: unknown) => { mocks.book(props); return <article>Book content</article>; } }));
vi.mock("@/components/legal/LegalContentClient", () => ({ LegalContentClient: (props: unknown) => { mocks.legal(props); return <article>Legal content</article>; } }));
vi.mock("@/components/services/CmsServicePage", () => ({
    CmsServicePage: (props: unknown) => { mocks.service(props); return <main id="main-content" tabIndex={-1}>Service content</main>; },
    getCmsServiceMetadata: mocks.metadata,
}));
vi.mock("@/components/resources/ResourcesDesktopExperience", () => ({ ResourcesDesktopExperience: (props: unknown) => { mocks.resources(props); return <section>Resources</section>; } }));
vi.mock("@/components/team/TeamHero", () => ({ TeamHero: () => <h1>Team</h1> }));
vi.mock("@/components/team/FounderSpotlight", () => ({ FounderSpotlight: (props: unknown) => { mocks.founder(props); return null; } }));
vi.mock("@/components/team/TeamGrid", () => ({ TeamGrid: (props: unknown) => { mocks.team(props); return null; } }));
vi.mock("@/components/home/FinalBookingCTA", () => ({ FinalBookingCTA: () => null }));
vi.mock("@/components/seo/JsonLd", () => ({ JsonLd: () => null }));
vi.mock("@/components/shop/ShopDesktopExperience", () => ({ ShopDesktopExperience: (props: unknown) => { mocks.shop(props); return <section>Shop</section>; } }));

const params = (locale: string, slug = "newly-published") => ({ params: Promise.resolve({ locale, slug }) });
beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetch.mockReset().mockResolvedValue({ data: null });
    mocks.legalPages.mockReset().mockResolvedValue([]);
    mocks.metadata.mockResolvedValue({ title: "Service metadata" });
});

describe("request-time CMS routes", () => {
    it.each(["en", "es"])("renders newly published books in %s without a static slug list", async locale => {
        const book = { title: "New guide", shortDescription: "Approved description" };
        mocks.fetch.mockResolvedValue({ data: book });
        const html = renderToStaticMarkup(await BookPage(params(locale)));
        expect(html).toContain('id="main-content" tabindex="-1"');
        expect(mocks.book).toHaveBeenCalledWith({ book });
        expect(mocks.fetch).toHaveBeenCalledWith(expect.objectContaining({ params: { locale, slug: "newly-published" } }));
        const metadata = await bookMetadata(params(locale));
        expect(metadata).toMatchObject({ title: "New guide — Free Download", description: "Approved description", alternates: { canonical: `https://unionnationaltax.com/${locale}/books/newly-published` } });
        expect(JSON.stringify(metadata.openGraph)).toContain("type=book");
    });
    it("uses book SEO overrides and marks unpublished search content noindex", async () => {
        mocks.fetch.mockResolvedValue({ data: { title: "Guide", seo: { metaTitle: "Approved title", metaDescription: "Approved text", noIndex: true, openGraphImage: { asset: { _ref: "image-fixture" } } } } });
        expect(await bookMetadata(params("es"))).toMatchObject({
            title: "Approved title", description: "Approved text", robots: { index: false, follow: false },
            openGraph: { images: [{ url: "https://cdn.example.test/social.png", width: 1200, height: 630, alt: "Guide" }] },
        });
    });
    it("provides book description fallback and fails missing books explicitly", async () => {
        mocks.fetch.mockResolvedValueOnce({ data: { title: "Guide" } });
        expect(await bookMetadata(params("en"))).toMatchObject({ description: expect.stringContaining("Get your free copy of Guide") });
        expect(await bookMetadata(params("en"))).toEqual({ title: "Book Not Found" });
        await expect(BookPage(params("en"))).rejects.toThrow("NOT_FOUND");
    });
    it.each(["en", "es"])("redirects the paid blueprint away from free book downloads in %s", async locale => {
        expect(await bookMetadata(params(locale, CONSTRUCTION_BLUEPRINT_SLUG))).toEqual({ robots: { index: false, follow: false } });
        await expect(BookPage(params(locale, CONSTRUCTION_BLUEPRINT_SLUG))).rejects.toThrow(`REDIRECT:/${locale}/shop/${CONSTRUCTION_BLUEPRINT_SLUG}`);
        expect(mocks.fetch).not.toHaveBeenCalled();
    });
    it.each(["en", "es"])("keeps the local privacy policy available in %s when CMS is down", async locale => {
        mocks.fetch.mockRejectedValue(new Error("CMS unavailable"));
        const html = renderToStaticMarkup(await LegalPage(params(locale, "privacy-policy")));
        expect(html).toContain('id="main-content" tabindex="-1"');
        expect(mocks.legal).toHaveBeenCalledWith(expect.objectContaining({ body: expect.any(Array), title: expect.stringMatching(locale === "es" ? /Privacidad/i : /Privacy/i) }));
        expect(await legalMetadata(params(locale, "privacy-policy"))).toMatchObject({ alternates: { canonical: `https://unionnationaltax.com/${locale}/legal/privacy-policy` } });
        await expect(LegalPage(params(locale, "terms"))).rejects.toThrow("CMS unavailable");
    });
    it("does not substitute the privacy policy for a missing legal page", async () => {
        await expect(LegalPage(params("en", "missing"))).rejects.toThrow("NOT_FOUND");
        expect(await legalMetadata(params("en", "missing"))).toEqual({ title: "en.LegalPage.notFound" });
        renderToStaticMarkup(await LegalPage(params("en", "privacy-policy")));
        expect(mocks.legal).toHaveBeenCalled();
    });
    it("renders CMS legal content and honors its search policy and update date", async () => {
        const page = { title: "Terms", body: [], lastUpdated: "2026-12-01", seo: { noIndex: true } };
        mocks.fetch.mockResolvedValue({ data: page });
        const html = renderToStaticMarkup(await LegalPage(params("en", "terms")));
        expect(html).toContain("December 1, 2026");
        expect(mocks.legal).toHaveBeenCalledWith({ body: [], title: "Terms" });
        expect(await legalMetadata(params("en", "terms"))).toMatchObject({ title: "Terms | Union National Tax", robots: { index: false, follow: false } });
        mocks.fetch.mockResolvedValue({ data: { title: "Terms", body: [] } });
        expect(renderToStaticMarkup(await LegalPage(params("es", "terms")))).not.toContain("updated");
    });
    it.each([
        ["s-corp-tax-advantage-program", "s-corp-tax-advantage"],
        ["tax-planning-consulting-services", "tax-planning"],
        ["tax-filing-preparation", "tax-preparation-and-filing"],
        ["fractional-cfo", "fractional-cfo"],
    ])("canonicalizes the legacy service %s", async (slug, canonical) => {
        await expect(ServicePage(params("es", slug))).rejects.toThrow(`REDIRECT:/es/${canonical}`);
        await serviceMetadata(params("es", slug));
        expect(mocks.metadata).toHaveBeenCalledWith({ cmsSlug: canonical, locale: "es", canonicalPath: `/${canonical}` });
    });
    it("resolves new service slugs through the responsible CMS component", async () => {
        renderToStaticMarkup(await ServicePage(params("en")));
        expect(mocks.service).toHaveBeenCalledWith({ cmsSlug: "newly-published", locale: "en", canonicalPath: "/services/newly-published" });
        expect(await serviceMetadata(params("en"))).toEqual({ title: "Service metadata" });
    });
    it("keeps resource types and display flags when combining CMS collections", async () => {
        const data = new Map<string, unknown>([
            [RESOURCES_PAGE_QUERY, { showBlogPosts: false, showPlaybooks: true, seo: { noIndex: true } }],
            [RESOURCES_BLOG_POSTS_QUERY, [{ _id: "post", title: "Article" }]],
            [RESOURCES_PLAYBOOKS_QUERY, [{ _id: "book", title: "Guide" }]],
        ]);
        mocks.fetch.mockImplementation(async ({ query }) => ({ data: data.get(query) }));
        renderToStaticMarkup(await ResourcesPage(params("es")));
        expect(mocks.resources).toHaveBeenCalledWith({
            officeEmail: "hello@unionnationaltax.com",
            blogPosts: [{ _id: "post", title: "Article", _type: "blogPost" }],
            playbooks: [{ _id: "book", title: "Guide", _type: "playbook" }],
            showBlogPosts: false, showPlaybooks: true,
        });
        expect(await resourcesMetadata(params("es"))).toMatchObject({ description: expect.stringContaining("Artículos"), robots: { index: false, follow: false } });
    });
    it("handles empty resource collections and unavailable metadata", async () => {
        renderToStaticMarkup(await ResourcesPage(params("en")));
        expect(mocks.resources).toHaveBeenCalledWith({ officeEmail: "hello@unionnationaltax.com", blogPosts: [], playbooks: [], showBlogPosts: true, showPlaybooks: true });
        mocks.fetch.mockRejectedValue(new Error("CMS unavailable"));
        expect(await resourcesMetadata(params("en"))).toMatchObject({ description: expect.stringContaining("Tax and business"), alternates: { canonical: "https://unionnationaltax.com/en/resources" } });
    });
    it("deduplicates the founder and uses only an approved founder title", async () => {
        const founder = { _id: "founder", name: "Fixture Founder" };
        const data = new Map<string, unknown>([
            [FOUNDER_QUERY, founder], [TEAM_MEMBERS_QUERY, [founder, { _id: "member" }]], [ABOUT_PAGE_QUERY, { approvedFounderTitle: "Approved role" }],
        ]);
        mocks.fetch.mockImplementation(async ({ query }) => ({ data: data.get(query) }));
        renderToStaticMarkup(await TeamPage(params("es")));
        expect(mocks.team).toHaveBeenCalledWith(expect.objectContaining({
            members: [{ ...founder, isFounder: true, role: "es.TeamPage.directory.founderRole" }, { _id: "member" }],
        }));
        expect(mocks.founder).toHaveBeenCalledWith({ founder, approvedTitle: "Approved role" });
        data.set(ABOUT_PAGE_QUERY, { approvedFounderTitle: { en: "Unapproved shape" } });
        renderToStaticMarkup(await TeamPage(params("en")));
        expect(mocks.founder).toHaveBeenLastCalledWith({ founder, approvedTitle: undefined });
    });
    it("supports empty team data and optional metadata images", async () => {
        renderToStaticMarkup(await TeamPage(params("en")));
        expect(mocks.team).toHaveBeenCalledWith(expect.objectContaining({ members: [] }));
        expect(await teamMetadata(params("en"))).toMatchObject({ title: "en.TeamPage.metadata.title", openGraph: { images: undefined } });
        mocks.fetch.mockResolvedValue({ data: { seo: { openGraphImage: {} } } });
        expect(await teamMetadata(params("es"))).toMatchObject({ openGraph: { images: ["https://cdn.example.test/social.png"] } });
    });
    it("filters retired shop offers, uses approved FAQ copy and preserves legal navigation", async () => {
        const product = { _id: "book", slug: "new-guide", title: "Guide", format: "bundle", price: 29 };
        const catalogRecord = { ...product, editions: [{ name: "PDF", format: "digital", price: 19 }] };
        const retired = { ...catalogRecord, _id: "retired", slug: "the-retirement-crisis-in-america" };
        const data = new Map<string, unknown>([
            [ALL_PRODUCTS_QUERY, [retired, catalogRecord]], [SHOP_PAGE_QUERY, { featuredProduct: retired, faq: [{ question: "Stale", answer: "Wrong promise" }] }],
            [SITE_SETTINGS_QUERY, { logoAlt: { asset: { url: "/logo.svg" } }, socialLinks: { linkedin: "https://example.test" } }],
        ]);
        mocks.fetch.mockImplementation(async ({ query }) => ({ data: data.get(query) }));
        mocks.legalPages.mockResolvedValue([{ pageType: "terms", slug: "terms-of-sale" }]);
        renderToStaticMarkup(await ShopPage(params("es")));
        const props = mocks.shop.mock.calls[0][0];
        expect(props).toMatchObject({ products: [product], featuredProduct: undefined, termsHref: "/legal/terms-of-sale", logoUrl: "/logo.svg" });
        expect(props.products[0]).not.toHaveProperty("editions");
        expect(props.faqItems).toHaveLength(3);
        expect(props.faqItems[0]).toEqual({ question: "es.Shop.Desktop.faq.items.0.question", answer: "es.Shop.Desktop.faq.items.0.answer" });
        data.set(SHOP_PAGE_QUERY, { featuredProduct: catalogRecord });
        renderToStaticMarkup(await ShopPage(params("en")));
        expect(mocks.shop).toHaveBeenLastCalledWith(expect.objectContaining({ featuredProduct: expect.objectContaining(product) }));
    });
    it("keeps shop navigation renderable when optional CMS collections fail", async () => {
        mocks.fetch.mockRejectedValue(new Error("CMS unavailable"));
        mocks.legalPages.mockRejectedValue(new Error("CMS unavailable"));
        expect(renderToStaticMarkup(await ShopPage(params("en")))).toContain('id="main-content" tabindex="-1"');
        expect(mocks.shop).toHaveBeenCalledWith(expect.objectContaining({ products: [], featuredProduct: undefined, termsHref: undefined, logoUrl: undefined }));
        expect(await shopMetadata(params("es"))).toMatchObject({ title: "es.Shop.Page.fallbackHeroTitle | Union National Tax", description: "es.Shop.Page.fallbackHeroSubtitle" });
    });
    it("never substitutes English SEO copy for missing Spanish shop metadata", async () => {
        mocks.fetch.mockResolvedValue({ data: { seo: { metaTitle: "English title", metaDescription: "English description", noIndex: true, openGraphImage: {} } } });
        expect(await shopMetadata(params("es"))).toMatchObject({ title: "es.Shop.Page.fallbackHeroTitle | Union National Tax", description: "es.Shop.Page.fallbackHeroSubtitle", robots: { index: false, follow: false }, openGraph: { images: ["https://cdn.example.test/social.png"] } });
        expect(await shopMetadata(params("en"))).toMatchObject({ title: "English title", description: "English description" });
        mocks.fetch.mockResolvedValue({ data: { seo: { spanishMetaTitle: "Título", spanishMetaDescription: "Descripción" } } });
        expect(await shopMetadata(params("es"))).toMatchObject({ title: "Título", description: "Descripción", openGraph: { title: "Título", description: "Descripción" } });
        expect(await shopMetadata(params("en"))).toMatchObject({ openGraph: {}, twitter: {} });
    });
});
