import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { evaluate, parse } from "groq-js";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import BlogIndex, { generateMetadata as generateIndexMetadata } from "./page";
import BlogArticle, { generateMetadata } from "./[slug]/page";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const fetchMock = vi.hoisted(() => vi.fn());
const catalogs = { en, es };

vi.mock("@/sanity/lib/live", () => ({ sanityFetch: fetchMock }));
vi.mock("@/components/layout/HeaderWrapper", () => ({ HeaderWrapper: () => null }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));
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
});

const legacyMedia = {
    featuredImage: { asset: { _ref: "image-photo-400x400-png" }, alt: "Unused cover" },
    coverImage: { asset: { _ref: "image-photo-400x400-png" } },
    imageGallery: [{ _key: "gallery", asset: { _ref: "image-photo-400x400-png" } }],
    seo: { openGraphImage: { asset: { _ref: "image-photo-400x400-png" } } },
};

function stubContentLake(dataset: object[]) {
    fetchMock.mockImplementation(async ({ query, params }) => ({
        data: await (await evaluate(parse(query, { params }), { dataset, params })).get(),
    }));
}

const localeCases = [
    { locale: "en", title: "Tax checklist", excerpt: "Organize your quarterly records.", other: "Cash flow", keyword: "QUARTERLY" },
    { locale: "es", title: "Lista tributaria", excerpt: "Organice su documentación trimestral.", other: "Flujo de efectivo", keyword: "DOCUMENTACIÓN" },
] as const;

describe.each(localeCases)("blog in $locale", ({ locale, title, excerpt, other, keyword }) => {
    const messages = catalogs[locale];
    const t = messages.Blog;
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

    it("shows the localized empty inventory message without a useless search", async () => {
        fetchMock.mockResolvedValue({ data: locale === "en" ? [] : null });
        const main = await renderIndex();
        expect(main.getByRole("heading", { name: t.emptyTitle })).toBeVisible();
        expect(main.getByText(t.emptyDescription)).toBeVisible();
        expect(main.queryByRole("searchbox")).not.toBeInTheDocument();
        expect(main.queryByRole("link")).not.toBeInTheDocument();
    });

    it("shows headline-first text cards; only search narrows the list, and clearing restores it and focus", async () => {
        stubContentLake([
            { _type: "blogPost", _id: "checklist", slug: { current: "checklist" }, title: { [locale]: title }, excerpt: { [locale]: excerpt }, ...legacyMedia },
            { _type: "blogPost", _id: "cash-flow", slug: { current: "cash-flow" }, title: { [locale]: other } },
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
        expect(main.queryByText(/Union National Team|Invalid Date|UNT/)).not.toBeInTheDocument();
        expect(main.queryByRole("img")).not.toBeInTheDocument();

        await user.type(search, ` ${keyword} `);
        expect(main.getAllByRole("link")).toHaveLength(1);
        expect(main.getByRole("link", { name: new RegExp(title) })).toBeVisible();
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
        })));

        const user = userEvent.setup();
        const main = await renderIndex("2");
        const pagination = within(main.getByRole("navigation", { name: t.pagination.label }));
        expect(pagination.getByRole("link", { current: "page" })).toHaveTextContent("2");
        expect(pagination.getByRole("link", { name: t.pagination.previous })).toHaveAttribute("href", `/${locale}/blog#blog-articles`);
        expect(pagination.getByRole("link", { name: t.pagination.next })).toHaveAttribute("href", `/${locale}/blog?page=3#blog-articles`);
        expect(main.getByRole("heading", { name: `${prefix} 10` })).toBeVisible();
        expect(main.queryByRole("heading", { name: `${prefix} 1` })).not.toBeInTheDocument();
        expect((await generateIndexMetadata(indexProps("2"))).alternates?.canonical).toBe(`https://unionnationaltax.com/${locale}/blog?page=2`);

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

    it.each([false, true])("renders the article without invented metadata or media (images supplied: %s)", async withImages => {
        const block = (key: string, text: string, style = "normal", listItem?: "bullet" | "number") => ({
            _key: key, _type: "block", style, listItem, children: [{ _key: `${key}-text`, _type: "span", text, marks: [] }],
        });
        const body = [
            block("intro", excerpt),
            ...(withImages ? [{ _key: "photo", _type: "image", asset: { _ref: "image-photo-400x400-png" }, alt: "Unused photo", caption: "Unused caption" }] : []),
            block("steps", t.articlesTitle, "h2"),
            block("income", "$10,000", "normal", "bullet"),
            block("pay", "$5,000", "normal", "number"),
        ];
        stubContentLake([{
            _type: "blogPost",
            _id: "checklist",
            slug: { current: "checklist" },
            title: { [locale]: title },
            excerpt: { [locale]: excerpt },
            body: { [locale]: body },
            ...(withImages && legacyMedia),
        }]);
        const { container } = render(<NextIntlClientProvider locale={locale} timeZone="UTC" messages={messages}>
            {await BlogArticle(props)}
        </NextIntlClientProvider>);
        const main = within(screen.getByRole("main"));
        expect(main.getByRole("heading", { level: 1, name: title })).toBeVisible();
        expect(main.getAllByRole("link")).toHaveLength(1);
        expect(main.getByRole("link", { name: t.backToBlog })).toHaveAttribute("href", `/${locale}/blog`);
        expect(main.queryByText(/Union National Team|Tax Strategist|min read|Expert Advisory|Unused caption/)).not.toBeInTheDocument();
        expect(container.querySelector("main img, main figure, main time, main aside")).toBeNull();
        expect(within(container.querySelector("article ul")!).getByRole("listitem")).toHaveTextContent("$10,000");
        expect(within(container.querySelector("article ol")!).getByRole("listitem")).toHaveTextContent("$5,000");

        const metadata = await generateMetadata(props);
        expect(metadata.title).toBe(`${title} | Union National Tax`);
        expect(metadata.openGraph?.images).toBeUndefined();
        expect(metadata.twitter?.images).toBeUndefined();
    });
});
