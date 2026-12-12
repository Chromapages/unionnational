import { render, screen, cleanup, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { evaluate, parse } from "groq-js";
import { NextIntlClientProvider } from "next-intl";
import { createElement } from "react";
import IndustryPage from "@/app/[locale]/hub/industries/[slug]/page";
import ResourcesPage from "@/app/[locale]/resources/page";
import { HubHero } from "@/components/hub/HubHero";
import { BlogCard } from "@/components/blog/BlogCard";
import { ResourcesDesktopExperience } from "@/components/resources/ResourcesDesktopExperience";
import { INDUSTRY_VERTICAL_QUERY, RESOURCES_PAGE_QUERY } from "@/sanity/lib/queries/resource-queries";
import { BLOG_POST_QUERY, BLOG_POSTS_QUERY } from "@/sanity/lib/queries/blog-queries";
import es from "@/messages/es.json";

const fetchMock = vi.hoisted(() => vi.fn());
vi.mock("@/sanity/lib/live", () => ({ sanityFetch: fetchMock }));
vi.mock("@/components/layout/HeaderWrapper", () => ({ HeaderWrapper: () => null }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));
vi.mock("@/components/hub/VerticalHero", () => ({ VerticalHero: () => null }));
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("next/image", () => ({
    default: ({ src, alt }: { src: string; alt: string }) => createElement("img", { src, alt }),
}));
vi.mock("next/link", () => ({ default: ({ children, ...props }: React.ComponentPropsWithoutRef<"a">) => <a {...props}>{children}</a> }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children, ...props }: React.ComponentPropsWithoutRef<"a">) => <a {...props} href={`/es${href}`}>{children}</a> }));

afterEach(cleanup);

describe("SEO resource links", () => {
    it("keeps articles beyond the first twelve discoverable in the archive query", async () => {
        const dataset = Array.from({ length: 13 }, (_, index) => ({
            _id: `post-${index}`, _type: "blogPost", title: `Article ${index}`, slug: { current: `article-${index}` }, publishedAt: "2026-10-01T00:00:00Z",
            body: [{ _type: "block", children: [{ _type: "span", text: `Article ${index}` }] }],
        }));
        const posts = await (await evaluate(parse(BLOG_POSTS_QUERY), { dataset, params: { locale: "en" } })).get();
        expect(posts).toHaveLength(13);
        expect(posts.map((post: { slug: string }) => post.slug)).toContain("article-12");
    });

    it("omits deleted category references instead of returning null categories to cards", async () => {
        const dataset = [
            { _id: "post", _type: "blogPost", title: "Tax Guide", slug: { current: "tax-guide" }, body: [{ _type: "block", children: [{ _type: "span", text: "Published guide" }] }], categories: ["deleted", "tax"].map(_ref => ({ _type: "reference", _ref })) },
            { _id: "tax", _type: "blogCategory", title: "Tax", slug: { current: "tax" } },
        ];
        const posts = await (await evaluate(parse(BLOG_POSTS_QUERY), { dataset, params: { locale: "en" } })).get();
        expect(posts[0].categories).toEqual([{ title: "Tax", slug: "tax" }]);
    });

    it("keeps author text and noIndex, and does not treat an image-only Spanish body as a translation", async () => {
        const params = { locale: "es", slug: "tax-guide" };
        const dataset = [
            {
                _id: "post", _type: "blogPost", slug: { current: "tax-guide" }, title: { en: "Guide", es: "Guía" },
                author: { _ref: "author" }, seo: { noIndex: true },
                body: {
                    en: [{ _type: "block", _key: "intro", children: [{ _type: "span", text: "Read the guide." }] }],
                    es: [{ _type: "image", _key: "legacy", asset: { _ref: "cover" } }],
                },
            },
            { _id: "author", _type: "teamMember", name: "Example author", role: { en: "Editor", es: "Editora" }, image: { asset: { _ref: "cover" } } },
            { _id: "cover", _type: "sanity.imageAsset", url: "/example-cover.png" },
        ];
        const post = await (await evaluate(parse(BLOG_POST_QUERY, { params }), { dataset, params })).get();
        expect(post.author).toMatchObject({ name: "Example author", role: "Editora" });
        expect(post.author).not.toHaveProperty("image");
        expect(post.seo.noIndex).toBe(true);
        expect(post.hasSpanishTranslation).toBe(false);
        expect(post.body).toEqual(dataset[0].body?.en);
    });

    it.each(["blogPost", "playbook"] as const)("keeps the Resources %s link and only renders a cover for the playbook", async type => {
        const image = { asset: { _type: "reference", _ref: "cover" } };
        const dataset = [
            { _type: "resourcesPage", _id: "resources", featuredResource: { _type: "reference", _ref: "resource" } },
            { _type: type, _id: "resource", title: { es: "Recurso de prueba" }, slug: { current: "sample" }, coverImage: image, featuredImage: image, body: { es: [{ _type: "block", children: [{ _type: "span", text: "Recurso publicado" }] }] } },
            { _id: "cover", _type: "sanity.imageAsset", url: "/example-cover.png" },
        ];
        fetchMock.mockImplementation(async ({ query, params }) => ({
            data: await (await evaluate(parse(query, { params }), { dataset, params })).get(),
        }));
        const { container } = render(<NextIntlClientProvider locale="es" timeZone="UTC" messages={es}>
            {await ResourcesPage({ params: Promise.resolve({ locale: "es" }) })}
        </NextIntlClientProvider>);
        const expectedHref = type === "blogPost" ? "/es/blog/sample" : "/es/hub/playbooks/sample";
        expect(screen.getByRole("link", { name: /Recurso de prueba/ })).toHaveAttribute("href", expectedHref);
        const card = container.querySelector('[data-resource-card="featured"]');
        expect(card).toBeInTheDocument();
        const cover = card?.querySelector("img");
        const params = { locale: "es" };
        const page = await (await evaluate(parse(RESOURCES_PAGE_QUERY, { params }), { dataset, params })).get();
        if (type === "playbook") {
            expect(cover).toHaveAttribute("src", "/example-cover.png");
            expect(page.featuredResource.coverImage.asset.url).toBe("/example-cover.png");
        } else {
            expect(cover).toBeNull();
            expect(page.featuredResource.coverImage).toBeNull();
        }
        expect(page.featuredResource).not.toHaveProperty("featuredImage");
    });

    it("lets a Spanish keyboard user load the remaining resource cards", async () => {
        const blogPosts = Array.from({ length: 12 }, (_, index) => ({
            _type: "blogPost" as const, _id: `guide-${index}`, slug: `guide-${index}`, title: `Guía ${index + 1}`,
        }));
        const user = userEvent.setup();
        render(<NextIntlClientProvider locale="es" timeZone="UTC" messages={es}>
            <ResourcesDesktopExperience officeEmail="updates@example.test" blogPosts={blogPosts} playbooks={[]} showBlogPosts showPlaybooks={false} />
        </NextIntlClientProvider>);
        const catalog = within(screen.getByRole("region", { name: "Todos los recursos" }));
        expect(catalog.getAllByRole("link")).toHaveLength(6);
        catalog.getByRole("button", { name: "Cargar más" }).focus();
        await user.keyboard("{Enter}");
        expect(catalog.getAllByRole("link")).toHaveLength(8);
        expect(catalog.queryByRole("button", { name: "Cargar más" })).not.toBeInTheDocument();
        expect(screen.getByText("Se cargaron 2 recursos adicionales. 8 recursos en la lista.")).toBeInTheDocument();
    });

    it("sorts the Spanish catalog without resetting the selection when the panel is dismissed", async () => {
        const blogPosts = Array.from({ length: 8 }, (_, index) => ({
            _type: "blogPost" as const, _id: `sort-${index}`, slug: `sort-${index}`, title: `Guía ${index + 1}`,
            publishedAt: `2026-11-0${index + 1}T00:00:00Z`,
        }));
        const user = userEvent.setup();
        render(<NextIntlClientProvider locale="es" timeZone="UTC" messages={es}>
            <ResourcesDesktopExperience officeEmail="updates@example.test" blogPosts={blogPosts} playbooks={[]} showBlogPosts showPlaybooks={false} />
        </NextIntlClientProvider>);
        const catalog = within(screen.getByRole("region", { name: "Todos los recursos" }));
        const trigger = catalog.getByRole("button", { name: "Ordenar" });
        const firstResource = () => catalog.getAllByRole("link")[0];
        expect(firstResource()).not.toHaveAttribute("href", "/es/blog/sort-7");
        trigger.focus();
        await user.keyboard("{Enter}");
        const picker = within(screen.getByRole("dialog", { name: "Ordenar" }));
        const select = picker.getByRole("combobox", { name: "Ordenar" });
        expect(select).toHaveFocus();
        await user.selectOptions(select, "newest");
        expect(firstResource()).toHaveAttribute("href", "/es/blog/sort-7");
        await user.keyboard("{Escape}");
        expect(screen.queryByRole("dialog", { name: "Ordenar" })).not.toBeInTheDocument();
        await user.click(trigger);
        expect(screen.getByRole("combobox", { name: "Ordenar" })).toHaveValue("newest");
    });

    it("projects the owning published playbook and links string slugs to their localized canonical routes", async () => {
        const dataset = [
            { _id: "industry", _type: "industryVertical", isActive: true, slug: { current: "contractors" }, title: "Contractors", featuredPlaybookChapters: ["generic-chapter", "scorp-chapter", "orphan"].map(_ref => ({ _type: "reference", _ref })), relatedPlaybooks: ["generic", "scorp"].map(_ref => ({ _type: "reference", _ref })) },
            { _id: "generic", _type: "playbook", title: "Contractor Guide", slug: { current: "contractor-guide" }, chapters: [{ _type: "reference", _ref: "generic-chapter" }] },
            { _id: "scorp", _type: "playbook", title: "S-Corp Guide", slug: { current: "s-corp-playbook" }, chapters: [{ _type: "reference", _ref: "scorp-chapter" }] },
            { _id: "private", _type: "playbook", isPublished: false, slug: { current: "private" }, chapters: [{ _type: "reference", _ref: "orphan" }] },
            { _id: "generic-chapter", _type: "playbookChapter", title: "Deductions", slug: { current: "deductions" }, chapterNumber: 1 },
            { _id: "scorp-chapter", _type: "playbookChapter", title: "Compensation", slug: { current: "compensation" }, chapterNumber: 2 },
            { _id: "orphan", _type: "playbookChapter", title: "Orphan", slug: { current: "orphan" }, chapterNumber: 3 },
        ];
        const data = await (await evaluate(parse(INDUSTRY_VERTICAL_QUERY), { dataset, params: { locale: "es", slug: "contractors" } })).get();
        expect(data.featuredPlaybookChapters.map((chapter: { playbookSlug: string | null }) => chapter.playbookSlug)).toEqual(["contractor-guide", "s-corp-playbook", null]);
        fetchMock.mockResolvedValue({ data });
        render(await IndustryPage({ params: Promise.resolve({ locale: "es", slug: "contractors" }) }));
        expect(screen.getByRole("link", { name: /Deductions/ })).toHaveAttribute("href", "/es/hub/playbooks/contractor-guide/deductions");
        expect(screen.getByRole("link", { name: /Compensation/ })).toHaveAttribute("href", "/es/hub/s-corp-playbook/compensation");
        expect(screen.getByRole("link", { name: /Contractor Guide/ })).toHaveAttribute("href", "/es/hub/playbooks/contractor-guide");
        expect(screen.getByRole("link", { name: /S-Corp Guide/ })).toHaveAttribute("href", "/es/hub/s-corp-playbook");
        expect(screen.queryByRole("link", { name: /Orphan/ })).not.toBeInTheDocument();
    });

    it("links each featured playbook to its own locale-aware route and renders the localized hero actions", () => {
        render(<NextIntlClientProvider locale="es" timeZone="America/Denver" messages={es}>
            <HubHero title="Guides" subtitle="Resources" featuredPlaybooks={[
                { _id: "generic", slug: "contractor-guide", title: "Contractor Guide" },
                { _id: "scorp", slug: "s-corp-playbook", title: "S-Corp Guide" },
            ]} industryVerticals={[
                { _id: "industry", slug: "contractors", title: "Contractors", painPoints: ["a", "b", "c"] },
            ]} />
        </NextIntlClientProvider>);
        expect(screen.getByRole("link", { name: "Contractor Guide" })).toHaveAttribute("href", "/es/hub/playbooks/contractor-guide");
        expect(screen.getByRole("link", { name: "S-Corp Guide" })).toHaveAttribute("href", "/es/hub/s-corp-playbook");
        expect(screen.getByText("Centro de Autoridad")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Explorar Libros de Estrategia/ })).toHaveAttribute("href", "/es/hub/s-corp-playbook");
        expect(screen.getByText("3 puntos críticos abordados")).toBeInTheDocument();
    });

    it("keeps blog archive article links in the current locale", () => {
        render(<NextIntlClientProvider locale="es" timeZone="America/Denver" messages={es}>
            <BlogCard post={{ _id: "post", _type: "blogPost", _rev: "1", _createdAt: "2026-10-01T00:00:00Z", _updatedAt: "2026-10-01T00:00:00Z", title: "Tax Guide", slug: "tax-guide", publishedAt: "2026-10-01T00:00:00Z", excerpt: "Tax guidance" }} />
        </NextIntlClientProvider>);
        expect(screen.getByRole("link")).toHaveAttribute("href", "/es/blog/tax-guide");
    });
});
