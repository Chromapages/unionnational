import { describe, expect, it, vi } from "vitest";
import { publishedAreas } from "@/sanity/lib/serviceAreas";
import { areaDrafts } from "@/data/areaDrafts";
import { client } from "@/sanity/lib/client";
import sitemap, { revalidate } from "./sitemap";
import { evaluate, parse } from "groq-js";

vi.mock("server-only", () => ({}));
vi.mock("@/sanity/lib/serviceAreas", () => ({ publishedAreas: vi.fn(async () => []) }));
vi.mock("@/sanity/lib/client", () => ({ client: { fetch: vi.fn() } }));

describe("sitemap", () => {
    it("lists the construction Blueprint only at its shop destination and keeps other book pages", async () => {
        const slug = "the-money-making-blueprint-for-construction-companies";
        vi.mocked(client.fetch).mockResolvedValueOnce({ products: [
            { slug, shopDescriptions: { en: "Construction guide", es: "Guía de construcción" } },
            { slug: "another-guide" },
        ] } as never);
        const urls = (await sitemap()).map(entry => entry.url);
        for (const locale of ["en", "es"]) {
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/shop/${slug}`);
            expect(urls).not.toContain(`https://unionnationaltax.com/${locale}/books/${slug}`);
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/books/another-guide`);
        }
    });

    it("lists only published areas and pairs exact translated URLs", async () => {
        vi.mocked(client.fetch).mockResolvedValue({} as never);
        const pilot = areaDrafts.filter(a => a.key === "salt-lake-county");
        vi.mocked(publishedAreas).mockResolvedValueOnce(pilot);
        const pages = (await sitemap()).filter(entry => entry.url.endsWith("-salt-lake-county"));
        expect(pages).toHaveLength(2);
        for (const page of pages) {
            expect(page.alternates?.languages).toEqual({
                en: expect.stringMatching(/\/en\/tax-services-salt-lake-county$/),
                es: expect.stringMatching(/\/es\/servicios-de-impuestos-salt-lake-county$/),
            });
        }
        expect((await sitemap()).some(entry => entry.url.endsWith("/areas-we-serve"))).toBe(false);
    });

    it("includes the tax-resolution canonical route in both languages without a duplicate services alias", async () => {
        vi.mocked(client.fetch).mockResolvedValue({ services: [{ slug: "back-taxes-irs-tax-resolution" }] } as never);
        const urls = (await sitemap()).map(entry => entry.url);
        for (const locale of ["en", "es"]) {
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/back-taxes-irs-tax-resolution`);
            expect(urls).not.toContain(`https://unionnationaltax.com/${locale}/services/back-taxes-irs-tax-resolution`);
        }
    });
    it("includes public route families for both locales and omits noindex records", async () => {
        vi.mocked(client.fetch).mockResolvedValue({
            services: [{ slug: "custom-advisory", _updatedAt: "2026-09-30T00:00:00Z" }],
            posts: [{ slug: "tax-update", hasEnglishContent: true, hasSpanishTranslation: true, _updatedAt: "2026-09-30T00:00:00Z" }],
            products: [
                { slug: "guide", shopDescriptions: { en: "A published guide", es: "Una guia publicada" }, _updatedAt: "2026-09-30T00:00:00Z" },
                { slug: "private-guide", noIndex: true, _updatedAt: "2026-09-30T00:00:00Z" },
            ],
            legals: [{ slug: "privacy-policy", _updatedAt: "2026-09-30T00:00:00Z" }],
            industries: [{ slug: "contractors", _updatedAt: "2026-09-30T00:00:00Z" }],
            playbooks: [{ slug: "field-guide", _updatedAt: "2026-09-30T00:00:00Z" }],
        } as never);

        const result = await sitemap();
        const urls = result.map((entry) => entry.url);
        for (const path of ["/", "/services", "/blog/tax-update", "/services/custom-advisory", "/shop/guide", "/books/guide", "/legal/privacy-policy", "/hub/industries/contractors", "/hub/playbooks/field-guide"]) {
            for (const locale of ["en", "es"]) {
                expect(urls).toContain(`https://unionnationaltax.com/${locale}${path === "/" ? "" : path}`);
            }
        }
        expect(urls.some((url) => url.includes("private-guide"))).toBe(false);
        expect(urls.some((url) => url.includes("/shop/cart") || url.includes("/shop/success"))).toBe(false);
        expect(urls.length).toBe(new Set(urls).size);
        expect(vi.mocked(client.fetch).mock.calls[0]?.[0]).toContain('_type == "servicePage"');
        expect(vi.mocked(client.fetch).mock.calls[0]?.[0]).toContain('_type == "blogPost"');
    });

    it("propagates temporary CMS failures instead of publishing a reduced sitemap", async () => {
        vi.mocked(client.fetch).mockRejectedValue(new Error("CMS unavailable"));
        await expect(sitemap()).rejects.toThrow("CMS unavailable");
        expect(revalidate).toBeGreaterThan(0);
        expect(revalidate).toBeLessThanOrEqual(3600);
    });

    it("includes attached public guidance-request chapters and privacy fallback but excludes empty and missing chapters", async () => {
        vi.mocked(client.fetch).mockResolvedValue({
            playbooks: [
                { slug: "field-guide", chapters: [
                    { slug: "deductions", _updatedAt: "2026-09-29T00:00:00Z" },
                    { slug: "guidance", isGated: true }, { slug: "empty", hasPublicContent: false }, null, { slug: "" },
                ] },
                { slug: "s-corp-playbook", chapters: [{ slug: "compensation" }] },
            ],
        } as never);
        const result = await sitemap();
        const urls = result.map((entry) => entry.url);

        for (const locale of ["en", "es"]) {
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/hub/playbooks/field-guide/deductions`);
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/hub/playbooks/field-guide/guidance`);
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/hub/s-corp-playbook/compensation`);
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/legal/privacy-policy`);
        }
        expect(urls.some((url) => url.includes("/empty"))).toBe(false);
        expect(result.find((entry) => entry.url.endsWith("/field-guide/deductions"))?.lastModified).toEqual(new Date("2026-09-29T00:00:00Z"));
    });

    it("advertises only shop locales with a published description while retaining book landing pages", async () => {
        vi.mocked(client.fetch).mockResolvedValue({ products: [
            { slug: "placeholder", shopDescriptions: { en: "Description coming soon", es: "Coming soon" } },
            { slug: "partial", shopDescriptions: { en: "Published guide", es: "" } },
        ] } as never);
        const result = await sitemap();
        const urls = result.map((entry) => entry.url);

        expect(urls).not.toContain("https://unionnationaltax.com/en/shop/placeholder");
        expect(urls).not.toContain("https://unionnationaltax.com/es/shop/partial");
        expect(urls).toContain("https://unionnationaltax.com/en/shop/partial");
        expect(urls).toContain("https://unionnationaltax.com/en/books/placeholder");
        expect(result.find((entry) => entry.url.endsWith("/en/shop/partial"))?.alternates?.languages).toEqual({ en: "https://unionnationaltax.com/en/shop/partial" });
    });

    it("does not revive an explicitly noindexed privacy policy through the fallback", async () => {
        vi.mocked(client.fetch).mockResolvedValue({
            legals: [{ slug: "privacy-policy", noIndex: true }],
        } as never);

        const urls = (await sitemap()).map((entry) => entry.url);
        expect(urls.some((url) => url.endsWith("/legal/privacy-policy"))).toBe(false);
    });

    it("omits noindexed singleton and canonical CMS service paths in both locales", async () => {
        vi.mocked(client.fetch).mockResolvedValue({
            singletons: [
                { path: "", noIndex: true },
                { path: "/about", noIndex: true },
                { path: "/resources", noIndex: true },
                { path: "/contact", noIndex: true },
            ],
            services: [
                { slug: "tax-planning", noIndex: true },
                { slug: "fractional-cfo", noIndex: false },
                { slug: "custom-advisory", noIndex: true },
                { slug: "tax-planning-consulting", noIndex: true },
            ],
        } as never);
        const urls = (await sitemap()).map((entry) => entry.url);

        for (const locale of ["en", "es"]) {
            for (const path of ["", "/about", "/resources", "/contact", "/tax-planning", "/services/custom-advisory"]) {
                expect(urls).not.toContain(`https://unionnationaltax.com/${locale}${path}`);
            }
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/fractional-cfo`);
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/services`);
        }
    });

    it("does not infer noindex from absent singleton records or a noindexed service alias", async () => {
        vi.mocked(client.fetch).mockResolvedValue({
            singletons: [{ path: "/about", noIndex: false }, { path: "/resources", noIndex: null }],
            services: [{ slug: "tax-filing-preparation", noIndex: true }],
        } as never);
        const urls = (await sitemap()).map((entry) => entry.url);

        expect(urls).toContain("https://unionnationaltax.com/en");
        expect(urls).toContain("https://unionnationaltax.com/es/about");
        expect(urls).toContain("https://unionnationaltax.com/en/resources");
        expect(urls).toContain("https://unionnationaltax.com/en/tax-preparation-and-filing");
    });

    it("advertises no URLs when the global site settings flag explicitly disables indexing", async () => {
        vi.mocked(client.fetch).mockResolvedValue({
            globalNoIndex: true,
            posts: [{ slug: "published-post" }],
            products: [{ slug: "published-book", shopDescriptions: { en: "Published guide" } }],
        } as never);

        expect(await sitemap()).toEqual([]);
    });

    it.each([false, undefined, null])("does not infer a global noindex flag from %s", async (globalNoIndex) => {
        vi.mocked(client.fetch).mockResolvedValue({ globalNoIndex } as never);

        const urls = (await sitemap()).map((entry) => entry.url);
        expect(urls).toContain("https://unionnationaltax.com/en");
        expect(urls).toContain("https://unionnationaltax.com/es");
    });

    it("excludes the noindexed shop index without changing independently eligible product routes", async () => {
        vi.mocked(client.fetch).mockResolvedValue({
            singletons: [{ path: "/shop", noIndex: true }],
            products: [{ slug: "guide", shopDescriptions: { en: "Published guide", es: "Guia publicada" } }],
        } as never);
        const urls = (await sitemap()).map((entry) => entry.url);

        for (const locale of ["en", "es"]) {
            expect(urls).not.toContain(`https://unionnationaltax.com/${locale}/shop`);
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/shop/guide`);
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/books/guide`);
        }
    });

    it("keeps public chapters discoverable when only the parent landing page is noindexed", async () => {
        vi.mocked(client.fetch).mockResolvedValue({
            playbooks: [
                { slug: "field-guide", noIndex: true, chapters: [{ slug: "public-chapter" }, { slug: "guidance-chapter", isGated: true }, { slug: "unavailable-chapter", hasPublicContent: false }] },
                { slug: "s-corp-playbook", noIndex: true, chapters: [{ slug: "compensation" }] },
            ],
        } as never);
        const urls = (await sitemap()).map((entry) => entry.url);

        for (const locale of ["en", "es"]) {
            expect(urls).not.toContain(`https://unionnationaltax.com/${locale}/hub/playbooks/field-guide`);
            expect(urls).not.toContain(`https://unionnationaltax.com/${locale}/hub/s-corp-playbook`);
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/hub/playbooks/field-guide/public-chapter`);
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/hub/playbooks/field-guide/guidance-chapter`);
            expect(urls).toContain(`https://unionnationaltax.com/${locale}/hub/s-corp-playbook/compensation`);
        }
        expect(urls.some((url) => url.endsWith("/unavailable-chapter"))).toBe(false);
    });

    it("evaluates referenced public content without advertising withheld, orphan or legacy-only payloads", async () => {
        const dataset = [
            { _id: "book", _type: "playbook", slug: { current: "public-book" }, chapters: ["public", "empty", "blank", "withheld", "missing"].map(_ref => ({ _type: "reference", _ref })) },
            { _id: "private-book", _type: "playbook", slug: { current: "withheld-book" }, isPublished: false },
            { _id: "public", _type: "playbookChapter", slug: { current: "public-guidance" }, isGated: true, content: { en: [{ _type: "block", children: [{ _type: "span", text: "Approved public chapter" }] }] } },
            { _id: "empty", _type: "playbookChapter", slug: { current: "empty" }, gatedContent: { en: [{ _type: "block" }] } },
            { _id: "blank", _type: "playbookChapter", slug: { current: "blank" }, content: { en: [{ _type: "block", children: [{ _type: "span", text: "" }] }] } },
            { _id: "withheld", _type: "playbookChapter", slug: { current: "withheld" }, isPublished: false, content: { en: [{ _type: "block" }] } },
            { _id: "orphan", _type: "playbookChapter", slug: { current: "orphan" }, content: { en: [{ _type: "block" }] } },
        ];
        vi.mocked(client.fetch).mockImplementation(async query => (await evaluate(parse(query), { dataset })).get());
        const urls = (await sitemap()).map(entry => entry.url);
        expect(urls).toContain("https://unionnationaltax.com/en/hub/playbooks/public-book/public-guidance");
        expect(urls).toContain("https://unionnationaltax.com/es/hub/playbooks/public-book/public-guidance");
        expect(urls.some(url => /\/(empty|blank|withheld|withheld-book|orphan)$/.test(url))).toBe(false);
    });

    it("advertises only actual public blog translations and uses the same language map for each article URL", async () => {
        const text = (value: string) => [{ _type: "block", children: [{ _type: "span", text: value }] }];
        const en = text("English article.");
        const es = text("Artículo en español.");
        const title = { en: "English title", es: "Título en español" };
        const post = (_id: string, body: unknown, overrides = {}) => ({
            _id, _type: "blogPost", slug: { current: _id }, title, body, ...overrides,
        });
        const dataset = [
            post("bilingual", { en, es }),
            post("english-only", { en, es: [{ _type: "image" }] }),
            post("blank-spanish", { en, es: text(" \n\t") }),
            post("blank-spanish-title", { en, es }, { title: { ...title, es: "   " } }),
            post("spanish-only", { es }),
            post("legacy-english", en, { title: title.en }),
            post("noindex", { en, es }, { seo: { noIndex: true } }),
            post("empty", { en: text(""), es: [] }),
            post("drafts.only", { en, es }, { slug: { current: "draft-only" } }),
            post("versions.release.only", { en, es }, { slug: { current: "release-only" } }),
        ];
        vi.mocked(client.fetch).mockImplementation(async query => (await evaluate(parse(query), { dataset })).get());

        const result = await sitemap();
        const enUrl = (slug: string) => `https://unionnationaltax.com/en/blog/${slug}`;
        const esUrl = (slug: string) => `https://unionnationaltax.com/es/blog/${slug}`;
        const articleLocales = new Map(result.filter(({ url }) => url.includes("/blog/")).map(entry => [entry.url, entry.alternates?.languages]));
        expect(articleLocales).toEqual(new Map([
            [enUrl("bilingual"), { en: enUrl("bilingual"), es: esUrl("bilingual") }],
            [esUrl("bilingual"), { en: enUrl("bilingual"), es: esUrl("bilingual") }],
            [enUrl("english-only"), { en: enUrl("english-only") }],
            [enUrl("blank-spanish"), { en: enUrl("blank-spanish") }],
            [enUrl("blank-spanish-title"), { en: enUrl("blank-spanish-title") }],
            [esUrl("spanish-only"), { es: esUrl("spanish-only") }],
            [enUrl("legacy-english"), { en: enUrl("legacy-english") }],
        ]));
    });
});
