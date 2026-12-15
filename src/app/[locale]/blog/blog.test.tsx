import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { evaluate, parse } from "groq-js";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import BlogIndex, { generateMetadata as generateIndexMetadata } from "./page";
import BlogArticle, { generateMetadata } from "./[slug]/page";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const { fetchMock, notFound } = vi.hoisted(() => ({
    fetchMock: vi.fn(),
    notFound: vi.fn(() => { throw new Error("Not found"); }),
}));
const catalogs = { en, es };
const site = "https://unionnationaltax.com";

vi.mock("@/sanity/lib/live", () => ({ sanityFetch: fetchMock }));
vi.mock("@/components/layout/HeaderWrapper", () => ({ HeaderWrapper: () => null }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("next-intl/server", async () => {
    const { createTranslator } = await import("next-intl");
    return {
        getTranslations: ({ locale, namespace }: { locale: "en" | "es"; namespace: "Blog" }) =>
            createTranslator({ locale, messages: catalogs[locale], namespace }),
    };
});
vi.mock("@/i18n/navigation", async () => {
    const { useLocale } = await import("next-intl");
    return {
        Link: ({ href, ...props }: React.ComponentProps<"a">) => <a {...props} href={`/${useLocale()}${href}`} />,
    };
});

afterEach(() => {
    cleanup();
    fetchMock.mockReset();
    notFound.mockClear();
});

const image = { _key: "photo", _type: "image", asset: { _ref: "image-photo-400x400-png" }, alt: "Unused photo", caption: "Unused caption" };
const legacyMedia = { featuredImage: image, coverImage: image, imageGallery: [image] };
const bilingualTitle = { en: "Tax checklist", es: "Lista tributaria" };
const bilingualExcerpt = { en: "Organize your quarterly records.", es: "Organice su documentación trimestral." };

function block(key: string, text: string, style = "normal", listItem?: "bullet" | "number") {
    return { _key: key, _type: "block", style, listItem, children: [{ _key: `${key}-text`, _type: "span", text, marks: [] }] };
}

function stubContentLake(dataset: object[]) {
    fetchMock.mockImplementation(async ({ query, params, perspective }) => {
        expect(perspective).toBe("published");
        return { data: await (await evaluate(parse(query, { params }), { dataset, params })).get() };
    });
}

const localeCases = [
    { locale: "en", emptyTitle: "No articles published yet.", other: "Cash flow", keyword: "QUARTERLY" },
    { locale: "es", emptyTitle: "Aún no hay artículos publicados.", other: "Flujo de efectivo", keyword: "DOCUMENTACIÓN" },
] as const;

describe.each(localeCases)("blog in $locale", ({ locale, emptyTitle, other, keyword }) => {
    const messages = catalogs[locale];
    const t = messages.Blog;
    const title = bilingualTitle[locale];
    const excerpt = bilingualExcerpt[locale];
    const props = { params: Promise.resolve({ locale, slug: "checklist" }) };

    function indexProps(page?: string | string[]) {
        return { params: props.params, searchParams: Promise.resolve({ page }) };
    }

    async function renderIndex(page?: string | string[]) {
        render(<NextIntlClientProvider locale={locale} timeZone="UTC" messages={messages}>
            {await BlogIndex(indexProps(page))}
        </NextIntlClientProvider>);
        return within(screen.getByRole("main"));
    }

    it("preserves the localized empty view and index metadata without search controls", async () => {
        fetchMock.mockResolvedValue({ data: locale === "en" ? [] : null });
        const main = await renderIndex();
        expect(main.getByRole("heading", { level: 1, name: t.insightsTitle })).toBeVisible();
        expect(main.getByRole("heading", { name: emptyTitle })).toBeVisible();
        expect(main.getByText(messages.BlogPage.empty.body)).toBeVisible();
        expect(main.queryByRole("searchbox")).not.toBeInTheDocument();
        expect(main.queryByRole("link")).not.toBeInTheDocument();
        expect(await generateIndexMetadata(indexProps())).toEqual({
            title: `${t.metaTitle} | Union National Tax`,
            description: t.metaDescription,
            alternates: { canonical: `${site}/${locale}/blog`, languages: { en: `${site}/en/blog`, es: `${site}/es/blog` } },
        });
    });

    it("shows only the published text cards in the current language and lets search clear back to those cards", async () => {
        stubContentLake([
            { _type: "blogPost", _id: "checklist", slug: { current: "checklist" }, title: bilingualTitle, excerpt: bilingualExcerpt, body: { [locale]: [block("intro", excerpt)] }, publishedAt: "2026-10-01", ...legacyMedia },
            { _type: "blogPost", _id: "cash-flow", slug: { current: "cash-flow" }, title: { [locale]: other }, body: { [locale]: [block("intro", other)] }, publishedAt: "2026-09-01" },
            { _type: "blogPost", _id: "image-only", slug: { current: "image-only" }, title: { [locale]: "Image only" }, body: { [locale]: [image] } },
            { _type: "blogPost", _id: "blank", slug: { current: "blank" }, title: { [locale]: "Blank body" }, body: { [locale]: [block("empty", " \n\t")] } },
            { _type: "blogPost", _id: "other-language", slug: { current: "other-language" }, title: bilingualTitle, body: { [locale === "en" ? "es" : "en"]: [block("intro", "Other language")] } },
            { _type: "blogPost", _id: "drafts.future", slug: { current: "future" }, title: bilingualTitle, body: { [locale]: [block("intro", "Draft text")] } },
        ]);
        const user = userEvent.setup();
        const main = await renderIndex();
        const search = main.getByRole("searchbox", { name: t.searchLabel });
        expect(main.getAllByRole("link")).toHaveLength(2);
        expect(main.queryByRole("button")).not.toBeInTheDocument();
        const link = main.getByRole("link", { name: new RegExp(title) });
        expect(link).toHaveAttribute("href", `/${locale}/blog/checklist`);
        expect(within(link).getByRole("heading", { level: 3, name: title })).toBeVisible();
        expect(within(link).getByText(excerpt)).toBeVisible();
        expect(within(link).getByText(t.readArticle)).toBeVisible();
        expect(main.queryByRole("img")).not.toBeInTheDocument();

        await user.type(search, ` ${keyword} `);
        expect(main.getAllByRole("link")).toHaveLength(1);
        expect(link).toBeVisible();
        await user.type(search, "no-such-article");
        expect(main.getByRole("heading", { name: t.noMatchesTitle })).toBeVisible();
        expect(main.getByRole("status")).toHaveTextContent(t.noMatchesTitle);
        expect(main.getByText(t.noMatchesDescription)).toBeVisible();
        expect(main.queryByRole("link")).not.toBeInTheDocument();

        await user.tab();
        expect(main.getByRole("button", { name: t.clearSearch })).toHaveFocus();
        await user.keyboard("{Enter}");
        expect(search).toHaveValue("");
        expect(search).toHaveFocus();
        expect(main.getAllByRole("link")).toHaveLength(2);
        await user.tab();
        expect(main.getByRole("link", { name: new RegExp(title) })).toHaveFocus();
    });

    it("links to the right archive pages and still searches off-page articles", async () => {
        const prefix = locale === "es" ? "Artículo" : "Article";
        stubContentLake(Array.from({ length: 19 }, (_, index) => ({
            _type: "blogPost", _id: `article-${index + 1}`, slug: { current: `entry-${index + 1}` },
            title: { [locale]: `${prefix} ${index + 1}` }, publishedAt: `2026-01-${String(20 - index).padStart(2, "0")}T00:00:00Z`,
            body: { [locale]: [block("intro", `${prefix} ${index + 1}`)] },
        })));

        const user = userEvent.setup();
        const main = await renderIndex("2");
        const pagination = within(main.getByRole("navigation", { name: t.pagination.label }));
        expect(pagination.getByRole("link", { current: "page" })).toHaveTextContent("2");
        expect(pagination.getByRole("link", { name: t.pagination.previous })).toHaveAttribute("href", `/${locale}/blog#blog-articles`);
        expect(pagination.getByRole("link", { name: t.pagination.next })).toHaveAttribute("href", `/${locale}/blog?page=3#blog-articles`);
        expect(main.getByRole("heading", { name: `${prefix} 10` })).toBeVisible();
        expect(main.queryByRole("heading", { name: `${prefix} 1` })).not.toBeInTheDocument();
        const metadata = await generateIndexMetadata(indexProps("2"));
        expect(metadata.alternates?.canonical).toBe(`https://unionnationaltax.com/${locale}/blog?page=2`);
        expect(metadata.title).toBe(`${t.metaTitle} | ${locale === "es" ? "Página" : "Page"} 2 | Union National Tax`);

        await user.type(main.getByRole("searchbox", { name: t.searchLabel }), `${prefix} 19`);
        expect(main.getByRole("heading", { name: `${prefix} 19` })).toBeVisible();
        expect(main.queryByRole("navigation", { name: t.pagination.label })).not.toBeInTheDocument();
        await user.click(main.getByRole("button", { name: t.clearSearch }));
        expect(main.getByRole("heading", { name: `${prefix} 10` })).toBeVisible();

        cleanup();
        const lastPage = await renderIndex("3");
        expect(lastPage.getByRole("heading", { name: `${prefix} 19` })).toBeVisible();
        expect(lastPage.getByRole("button", { name: t.pagination.next })).toBeDisabled();

        cleanup();
        const fallback = await renderIndex("500");
        expect(fallback.getByRole("heading", { name: `${prefix} 1` })).toBeVisible();
        expect(fallback.getByRole("button", { name: t.pagination.previous })).toBeDisabled();
        expect((await generateIndexMetadata(indexProps("500"))).alternates?.canonical).toBe(`https://unionnationaltax.com/${locale}/blog`);
    });

    it.each([false, true])("renders both article languages without media and respects explicit noindex (%s)", async noIndex => {
        const body = [
            block("intro", excerpt),
            image,
            block("steps", t.articlesTitle, "h1"),
            block("income", "$10,000", "normal", "bullet"),
            block("pay", "$5,000", "normal", "number"),
        ];
        stubContentLake([{
            _type: "blogPost",
            _id: "checklist",
            slug: { current: "checklist" },
            title: bilingualTitle,
            excerpt: bilingualExcerpt,
            body: {
                en: locale === "en" ? body : [block("english", "An English article")],
                es: locale === "es" ? body : [block("spanish", "Un artículo en español")],
            },
            seo: { noIndex, openGraphImage: image },
            ...legacyMedia,
        }]);
        const { container } = render(<NextIntlClientProvider locale={locale} timeZone="UTC" messages={messages}>
            {await BlogArticle(props)}
        </NextIntlClientProvider>);
        const main = within(screen.getByRole("main"));
        expect(main.getByRole("heading", { level: 1, name: title })).toHaveAttribute("lang", locale);
        expect(main.getByRole("heading", { level: 2, name: t.articlesTitle })).toBeVisible();
        expect(main.getByRole("link", { name: t.backToBlog })).toHaveAttribute("href", `/${locale}/blog`);
        expect(main.getByText(excerpt)).toBeVisible();
        expect(main.queryByText(/Union National Team|Tax Strategist|min read|Expert Advisory|Unused caption/)).not.toBeInTheDocument();
        expect(container.querySelector("main img, main figure, main time, main aside")).toBeNull();
        expect(within(container.querySelector("article ul")!).getByRole("listitem")).toHaveTextContent("$10,000");
        expect(within(container.querySelector("article ol")!).getByRole("listitem")).toHaveTextContent("$5,000");

        const metadata = await generateMetadata(props);
        expect(metadata.title).toBe(`${title} | Union National Tax`);
        expect(metadata.description).toBe(excerpt);
        expect(metadata.openGraph).toEqual({ type: "article", title, description: excerpt });
        expect(metadata.twitter).toEqual({ card: "summary", title, description: excerpt });
        expect(metadata.robots).toEqual(noIndex ? { index: false, follow: false } : undefined);
        expect(metadata.alternates).toEqual({
            canonical: `${site}/${locale}/blog/checklist`,
            languages: { en: `${site}/en/blog/checklist`, es: `${site}/es/blog/checklist` },
        });
    });
});

it.each([
    { variant: "image-only", incompleteSpanish: [image] },
    { variant: "blank text", incompleteSpanish: [block("blank", "  \n\t")] },
])("renders the complete English fallback without indexing $variant Spanish", async ({ incompleteSpanish }) => {
    const props = { params: Promise.resolve({ locale: "es", slug: "checklist" }) };
    const englishText = "English original body.";
    const publicPost = {
        _type: "blogPost", _id: "checklist", slug: { current: "checklist" },
        title: bilingualTitle, excerpt: bilingualExcerpt,
        body: { en: [block("original", englishText)], es: incompleteSpanish },
    };
    stubContentLake([{ ...publicPost, _id: "drafts.checklist", body: { ...publicPost.body, es: [block("draft", "Borrador sin publicar")] } }, publicPost]);
    render(<NextIntlClientProvider locale="es" timeZone="UTC" messages={es}>
        {await BlogArticle(props)}
    </NextIntlClientProvider>);
    expect(screen.getByRole("heading", { name: bilingualTitle.en })).toHaveAttribute("lang", "en");
    expect(screen.getByRole("article")).toHaveAttribute("lang", "en");
    expect(screen.getByText(englishText)).toBeVisible();
    expect(screen.getByRole("link", { name: es.Blog.backToBlog })).toHaveAttribute("href", "/es/blog");
    expect(await generateMetadata(props)).toMatchObject({
        title: `${bilingualTitle.en} | Union National Tax`,
        description: bilingualExcerpt.en,
        robots: { index: false, follow: false },
        alternates: { canonical: `${site}/en/blog/checklist`, languages: { en: `${site}/en/blog/checklist` } },
    });
});

it("serves the actual Spanish-only article but returns notFound for English and unpublished slugs", async () => {
    const translated = { _type: "blogPost", _id: "checklist", slug: { current: "checklist" }, title: bilingualTitle, body: { es: [block("post", "Consejos de impuestos")] } };
    stubContentLake([translated, { ...translated, _id: "drafts.future", slug: { current: "future" } }]);
    const esProps = { params: Promise.resolve({ locale: "es", slug: "checklist" }) };
    const enProps = { params: Promise.resolve({ locale: "en", slug: "checklist" }) };
    const draftProps = { params: Promise.resolve({ locale: "es", slug: "future" }) };
    expect((await generateMetadata(esProps)).alternates).toEqual({
        canonical: `${site}/es/blog/checklist`, languages: { es: `${site}/es/blog/checklist` },
    });
    await expect(BlogArticle(enProps)).rejects.toThrow("Not found");
    await expect(generateMetadata(draftProps)).rejects.toThrow("Not found");
});
