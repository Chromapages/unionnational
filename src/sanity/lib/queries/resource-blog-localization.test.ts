import { evaluate, parse } from "groq-js";
import { expect, it } from "vitest";
import { RESOURCES_BLOG_POSTS_QUERY, RESOURCES_PAGE_QUERY } from "./resource-queries";

const text = (value: string) => [{ _type: "block", children: [{ _type: "span", text: value }] }];
const reference = (id: string) => ({ _type: "reference", _ref: id });
const article = (id: string, spanish: boolean) => ({
    _id: id, _type: "blogPost", slug: { current: id },
    title: { en: "An English article", es: "Un artículo" },
    body: { en: text("English text"), es: spanish ? text("Texto en español") : [{ _type: "image" }] },
});

it("keeps ES resource links limited to published articles with an ES text body without hiding playbooks", async () => {
    const dataset = [
        article("translated", true), article("en-only", false), article("drafts.not-published", true),
        { _id: "guide", _type: "playbook", slug: { current: "guide" }, title: { es: "Guía" } },
    ];
    async function read(query: string, featured: string, locale = "es") {
        return (await evaluate(parse(query), {
            dataset: [...dataset, { _id: "resources", _type: "resourcesPage", featuredResource: reference(featured) }],
            params: { locale },
        })).get();
    }
    expect(await read(RESOURCES_BLOG_POSTS_QUERY, "translated")).toMatchObject([{ slug: "translated" }]);
    expect(await read(RESOURCES_PAGE_QUERY, "en-only")).toMatchObject({ featuredResource: null });
    expect(await read(RESOURCES_PAGE_QUERY, "en-only", "en")).toMatchObject({ featuredResource: { slug: "en-only" } });
    expect(await read(RESOURCES_PAGE_QUERY, "translated")).toMatchObject({ featuredResource: { slug: "translated" } });
    expect(await read(RESOURCES_PAGE_QUERY, "guide")).toMatchObject({ featuredResource: { slug: "guide" } });
});
