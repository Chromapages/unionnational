import { describe, expect, it, vi } from "vitest";
vi.mock("sanity", () => ({
    defineArrayMember: (value: unknown) => value,
    defineField: (value: unknown) => value,
    defineType: (value: unknown) => value,
}));
import { schema } from "./index";

type Validator = (value: unknown, context: { parent?: Record<string, unknown>; document?: Record<string, unknown> }) => unknown;
interface Field {
    name: string;
    type: string;
    fields?: Field[];
    of?: Field[];
    validation?: (rule: unknown) => unknown;
    hidden?: (context: { document?: Record<string, unknown> }) => boolean;
    readOnly?: boolean;
    preview?: { prepare?: (selection: Record<string, unknown>) => Record<string, unknown> };
}
const types = schema.types as unknown as Field[];
function field(path: string) {
    const [name, ...parts] = path.split(".");
    let result = types.find(type => type.name === name)!;
    for (const part of parts) {
        const array = part.endsWith("[]");
        result = result.fields!.find(item => item.name === part.replace("[]", ""))!;
        if (array) result = result.of![0];
    }
    if (!result) throw new Error(`Missing schema field ${path}`);
    return result;
}
function rules(path: string) {
    const calls: [string, unknown[]][] = [];
    const custom: Validator[] = [];
    const rule: Record<string, (...args: unknown[]) => unknown> = {};
    for (const name of ["required", "min", "max", "unique", "integer", "precision", "uri", "regex", "warning", "custom"]) {
        rule[name] = (...args: unknown[]) => {
            calls.push([name, args]);
            if (name === "custom") custom.push(args[0] as Validator);
            return rule;
        };
    }
    field(path).validation!(rule);
    return { calls, validate: (value: unknown, parent?: Record<string, unknown>) => custom[0](value, { parent }) };
}

describe("CMS authoring policies", () => {
    it.each([
        ["service", ["title", "slug", "heroHeadline", "keyBenefit", "heroCta", "heroCta.label", "heroCta.href", "heroSecondaryCta.label", "heroSecondaryCta.anchorTarget", "shortDescription", "accentColor", "faq[].question"]],
        ["servicePage", ["service", "title", "slug", "canonicalPath", "accentColor", "hero", "comparison", "process", "included", "faqSection", "closing"]],
        ["product", ["title", "slug", "coverImage", "price", "shortDescription", "editions[].name", "editions[].price"]],
        ["teamMember", ["name", "slug", "role", "credentials", "description", "image"]],
        ["blogPost", ["slug"]],
        ["blogCategory", ["title", "slug"]],
        ["faq", ["question", "answer"]],
        ["caseStudy", ["title", "slug"]],
        ["playbook", ["title", "slug"]],
        ["playbookChapter", ["title", "slug", "chapterNumber"]],
        ["industryVertical", ["title", "slug"]],
        ["pricingTier", ["name", "category"]],
        ["vslPage", ["title", "slug", "industry", "heroHeadline"]],
        ["legalPage", ["title", "slug", "pageType", "isPublished"]],
        ["siteSettings", ["companyName"]],
        ["resourcesPage", ["heroTitle"]],
        ["homePage", ["heroTitle"]],
    ])("%s keeps essential publishing fields required", (type, paths) => {
        for (const path of paths) expect(rules(`${type}.${path}`).calls, `${type}.${path}`).toContainEqual(["required", []]);
    });
    it.each([
        ["service.features", 3, 12], ["service.faq", 3, 6],
        ["servicePage.eligibility.items", 3, 6], ["servicePage.eligibility.primaryGroup.items", 1, 5],
        ["servicePage.eligibility.secondaryGroup.items", 1, 5], ["servicePage.comparison.pairs", 2, 6],
        ["servicePage.process.steps", 3, 6], ["servicePage.included.items", 3, 12],
        ["servicePage.faqSection.items", 3, 8],
    ] as const)("%s retains usable editorial collection bounds", (path, min, max) => {
        expect(rules(path).calls).toEqual([["min", [min]], ["max", [max]]]);
    });
    it.each(["service.pricingOffers", "servicePage.included.pricingOffers", "pricingPage.offers", "seo.keywords"])("%s rejects duplicate entries", path => {
        expect(rules(path).calls).toContainEqual(["unique", []]);
    });
    it("requires nonnegative prices, integral ordering and bounded review stars", () => {
        for (const path of ["product.price", "product.editions[].price"]) expect(rules(path).calls).toEqual([["required", []], ["min", [0]]]);
        expect(rules("service.outcomesOrder").calls).toEqual([["integer", []], ["min", [1]], ["max", [6]]]);
        expect(rules("testimonial.rating").calls).toEqual([["min", [1]], ["max", [5]]]);
    });
    it.each([
        ["service.heroHeadline", 96], ["service.keyBenefit", 180],
        ["service.heroCta.label", 40], ["service.heroSecondaryCta.label", 40],
        ["seo.metaTitle", 60], ["seo.metaDescription", 160],
    ] as const)("%s checks both translated lengths at the boundary", (path, limit) => {
        const { validate, calls } = rules(path);
        for (const value of [undefined, "", [], "Legacy text", { en: "x".repeat(limit), es: "x".repeat(limit) }, { en: 123 }]) expect(validate(value)).toBe(true);
        expect(validate({ en: "x".repeat(limit + 1) })).toBe(`EN must be ${limit} characters or fewer.`);
        expect(validate({ en: "x".repeat(limit + 1), es: "x".repeat(limit + 1) })).toBe(`EN and ES must be ${limit} characters or fewer.`);
        if (path.startsWith("seo.")) expect(calls).toContainEqual(["warning", []]);
    });
    it("requires FAQ questions to end in question marks in each translation", () => {
        const { validate } = rules("service.faq[].question");
        for (const value of [null, [], "Legacy question", {}, { en: "", es: 42 }, { en: "Ready? ", es: "¿Listo?" }]) expect(validate(value)).toBe(true);
        expect(validate({ en: "Missing", es: "Falta" })).toBe("EN and ES question text must end with a question mark.");
    });
    it("constrains CTA destinations, anchors, canonical paths and video protocols", () => {
        const { validate } = rules("service.heroCta.href");
        for (const value of [undefined, "/contact", "https://example.test/book"]) expect(validate(value)).toBe(true);
        for (const value of ["http://example.test", "javascript:alert(1)", "contact"]) expect(validate(value)).toMatch(/HTTPS/);
        const anchor = rules("service.heroSecondaryCta.anchorTarget").calls.find(([name]) => name === "regex")![1][0] as RegExp;
        expect(anchor.test("#included")).toBe(true);
        expect(anchor.test("https://example.test")).toBe(false);
        const canonical = rules("servicePage.canonicalPath").calls.find(([name]) => name === "regex")![1][0] as RegExp;
        expect(canonical.test("/tax-planning")).toBe(true);
        expect(canonical.test("//example.test")).toBe(false);
        for (const name of ["url", "captionsUrl"]) expect(rules(`servicePage.video.${name}`).calls).toEqual([["uri", [{ scheme: ["https"] }]]]);
    });
    it.each(["localizedString", "localizedText"])("%s warns about missing Spanish without blocking untranslated drafts", type => {
        const { validate } = rules(`${type}.es`);
        expect(validate(undefined, { en: "English" })).toEqual({ message: "Spanish translation is still empty.", level: "warning" });
        expect(validate("Español", { en: "English" })).toBe(true);
        expect(validate(undefined)).toBe(true);
    });
    it("handles empty and non-array Spanish rich text", () => {
        const { validate } = rules("localizedBlock.es");
        for (const value of [undefined, [], "text"]) expect(validate(value, { en: [{}] })).toMatchObject({ level: "warning" });
        expect(validate([{}], { en: [{}] })).toBe(true);
        expect(validate(undefined, { en: [] })).toBe(true);
        expect(validate(undefined)).toBe(true);
    });
    it("requires expiring availability copy and accepts an unpublished blank message", () => {
        const text = rules("homePage.ctaAvailabilityText").validate;
        const date = rules("homePage.ctaAvailabilityEndDate").validate;
        for (const value of [undefined, "", { en: " ", es: "" }]) expect(text(value)).toBe(true);
        expect(text({ en: "Available" })).toMatch(/end date/);
        expect(text({ es: "Disponible" }, { ctaAvailabilityEndDate: "2026-12-31" })).toBe(true);
        expect(date(undefined, { ctaAvailabilityText: { en: "Available" } })).toMatch(/end date/);
        expect(date("2026-12-31", { ctaAvailabilityText: { en: "Available" } })).toBe(true);
        expect(date(undefined)).toBe(true);
    });
    it("validates legal version numbers and suppresses redundant service SEO settings", () => {
        const { validate } = rules("legalPage.version");
        for (const value of [undefined, "1.0", "1.2.3"]) expect(validate(value)).toBe(true);
        for (const value of ["v1", "1", "1.2.3.4"]) expect(validate(value)).toMatch(/semántica/);
        for (const name of ["structuredDataType", "keywords"]) {
            const hidden = field(`seo.${name}`).hidden!;
            expect(hidden({ document: { _type: "servicePage" } })).toBe(true);
            expect(hidden({ document: { _type: "blogPost" } })).toBe(false);
            expect(hidden({})).toBe(false);
        }
    });
    it.each(["quote", "eyebrowLabel", "before", "after", "outcome"])("enforces testimonial %s only in the applicable format", name => {
        const { validate } = rules(`testimonial.${name}`);
        const requiredFormat = name === "quote" ? "quote" : "case-study";
        expect(validate(undefined, { format: requiredFormat })).not.toBe(true);
        expect(validate({ en: "Approved copy" }, { format: requiredFormat })).toBe(true);
        expect(validate(undefined, { format: requiredFormat === "quote" ? "case-study" : "quote" })).toBe(true);
    });
    it("keeps webhook recovery records read-only with distinguishable legacy previews", () => {
        const record = field("stripeWebhookIdempotency");
        expect(record.fields!.every(item => item.readOnly)).toBe(true);
        expect(record.preview!.prepare!({})).toEqual({ title: "unknown", subtitle: "Legacy event record" });
        expect(record.preview!.prepare!({ title: "pending_review", subtitle: "evt_fixture" })).toEqual({ title: "pending_review", subtitle: "evt_fixture" });
    });
    it.each([
        ["aboutPage", "About Page"], ["comparisonTable", "Untitled Comparison"], ["playbook", "Untitled Playbook"],
        ["industryVertical", "Untitled Industry"], ["playbookChapter", "Untitled Chapter"], ["product", "Untitled"],
        ["shopSettings", "Shop Settings"],
    ])("%s preview distinguishes incomplete and titled localized records", (type, fallback) => {
        const prepare = field(type).preview!.prepare!;
        expect(prepare({}).title).toBe(fallback);
        expect(prepare({ title: { en: "Fixture title" }, subtitle: { en: "Fixture subtitle" } }).title).toBe("Fixture title");
    });
    it("shows legal publication status, dates and product prices in editor previews", () => {
        const legal = field("legalPage").preview!.prepare!;
        expect(legal({})).toEqual({ title: "Untitled Legal Page", subtitle: "Unknown — Draft" });
        expect(legal({ title: "Policy", pageType: "privacy", isPublished: true, lastUpdated: "2026-12-01" })).toMatchObject({ title: "Policy", subtitle: expect.stringMatching(/PRIVACY — Published.*Updated:/) });
        const product = field("product").preview!.prepare!;
        expect(product({ title: { en: "Guide" }, subtitle: 35 }).subtitle).toBe("$35");
        expect(product({}).subtitle).toBe("No price");
        const blog = field("blogPost").preview!.prepare!;
        expect(blog({ title: "Article", author: "Fixture Author" })).toMatchObject({ subtitle: "by Fixture Author" });
        expect(blog({ title: "Draft" }).subtitle).toBeUndefined();
    });
});
