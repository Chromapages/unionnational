import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

const mocks = vi.hoisted(() => ({
    createClient: vi.fn(), fetch: vi.fn(), patch: vi.fn(), revision: vi.fn(), set: vi.fn(), commit: vi.fn(),
    backup: vi.fn(), failure: vi.fn(), exists: vi.fn(), read: vi.fn(),
}));
vi.mock("@sanity/client", () => ({ createClient: mocks.createClient }));
vi.mock("node:fs", () => ({ default: { existsSync: mocks.exists, readFileSync: mocks.read } }));
vi.mock("../../scripts/lib/sanity-mutation.mjs", async importOriginal => ({
    ...await importOriginal<typeof import("../../scripts/lib/sanity-mutation.mjs")>(),
    backupForMutation: mocks.backup, reportMutationFailure: mocks.failure,
}));

type Doc = { _id: string; _type: string; _rev: string } & Record<string, unknown>;
const localized = { en: "Original", es: "Traducción" };
const image = { asset: { _type: "reference", _ref: "image-fixture" }, alt: "Image description" };
const block = [{ _type: "block", _key: "body-1", children: [{ _type: "span", text: "Rich text" }] }];
const doc = (type: string, fields: Record<string, unknown> = {}): Doc => ({ _id: `fixture-${type}`, _type: type, _rev: "revision-1", ...fields });
const scalarContracts = {
    siteSettings: ["tagline", "ctaButtonText", "copyrightText"],
    homePage: ["heroTitle", "heroSubtitle", "heroCtaText", "heroSecondaryCtaText", "differentiationEyebrow", "differentiationTitle", "differentiationSubtitle", "differentiationCtaText", "nationwideBadge", "nationwideTitle", "nationwideSubtitle", "servicesEyebrow", "servicesTitle", "servicesSubtitle", "servicesButtonText", "ctaTitle", "ctaSubtitle", "ctaButtonText"],
    service: ["title", "shortDescription", "fullDescription", "impactGoal", "badge", "startingPrice", "whyChooseUsTitle", "whyChooseUsDescription", "targetAudience", "keyBenefit", "eligibility"],
    product: ["title", "shortDescription", "fullDescription", "badge"],
    teamMember: ["bioShort"],
    contactSettings: ["heroTitle", "heroSubtitle", "formTitle", "formSubtitle"],
    industryVertical: ["title", "description", "primaryKeyword"],
    playbookChapter: ["title", "content", "gatedContent"],
    comparisonTable: ["title", "subtitle", "unionNationalLabel", "badge"],
    blogPost: ["title", "excerpt", "body", "targetKeyword"],
    caseStudy: ["title", "clientIndustry", "challenge", "solution", "results", "clientQuote", "timeframe", "legalDisclaimer"],
    servicesPage: ["heroTitle", "heroSubtitle", "heroBadge", "ctaTitle", "ctaSubtitle", "ctaButtonText"],
    shopSettings: ["heroTitle", "heroSubtitle"],
    teamPage: ["heroBadge", "heroTitle", "heroSubtitle", "founderSectionTitle", "teamSectionTitle", "teamSectionSubtitle", "hiringBadge", "hiringTitle", "hiringDescription", "hiringCtaText", "ctaTitle", "ctaSubtitle", "ctaButtonText"],
    playbook: ["title", "description"],
    legalPage: ["title", "body", "intro"],
};

let log: MockInstance<typeof console.log>;
beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SANITY_PROJECT_ID", "fixture-project");
    vi.stubEnv("NEXT_PUBLIC_SANITY_DATASET", "fixture-dataset");
    vi.stubEnv("NEXT_PUBLIC_SANITY_API_VERSION", "2026-01-09");
    vi.stubEnv("SANITY_AUTH_TOKEN", "synthetic-token");
    vi.spyOn(process, "argv", "get").mockReturnValue(["node", "migration"]);
    log = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Unexpected live network request"); }));
    mocks.exists.mockReturnValue(false);
    mocks.fetch.mockResolvedValue([]);
    mocks.backup.mockResolvedValue(undefined);
    mocks.commit.mockResolvedValue({});
    mocks.createClient.mockReturnValue({ fetch: mocks.fetch, patch: mocks.patch });
    mocks.patch.mockReturnValue({ ifRevisionId: mocks.revision });
    mocks.revision.mockReturnValue({ set: mocks.set });
    mocks.set.mockReturnValue({ commit: mocks.commit });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

async function run(documents: Doc[], apply = false) {
    mocks.fetch.mockResolvedValue(documents);
    if (apply) vi.spyOn(process, "argv", "get").mockReturnValue(["node", "migration", "--apply", "--target=fixture-dataset", "--project=fixture-project"]);
    await import("./migrate-schemas-i18n");
    await vi.waitFor(() => expect(
        mocks.failure.mock.calls.length || log.mock.calls.some(args => String(args[0]).includes("Migration completed.")),
    ).toBeTruthy());
}

describe("field-level localization migration", () => {
    it("previews published documents by default and never backs up or writes", async () => {
        await run([doc("service", { title: "Legacy title" })]);
        expect(mocks.fetch).toHaveBeenCalledWith(expect.stringContaining('!(_id in path("drafts.**"))'), { types: Object.keys(scalarContracts) });
        expect(mocks.backup).not.toHaveBeenCalled();
        expect(mocks.patch).not.toHaveBeenCalled();
        expect(log).toHaveBeenCalledWith("[DRY RUN] No actual database writes were executed.");
    });
    it.each(Object.entries(scalarContracts))("localizes legacy %s copy without changing source documents", async (type, fields) => {
        const original = doc(type, Object.fromEntries(fields.map(field => [field, `Copy for ${field}`])));
        const before = structuredClone(original);
        await run([original], true);
        expect(mocks.set).toHaveBeenCalledExactlyOnceWith(Object.fromEntries(fields.map(field => [field, { en: `Copy for ${field}` }])));
        expect(original).toEqual(before);
        expect(mocks.revision).toHaveBeenCalledExactlyOnceWith("revision-1");
        expect(mocks.backup.mock.invocationCallOrder[0]).toBeLessThan(mocks.patch.mock.invocationCallOrder[0]);
    });
    it("is idempotent for translated, blank, missing and rich-text fields", async () => {
        const documents = Object.entries(scalarContracts).flatMap(([type, fields]) => [
            doc(type),
            doc(type, Object.fromEntries(fields.map(field => [field, localized]))),
            doc(type, Object.fromEntries(fields.map(field => [field, "  "]))),
        ]);
        documents.push(doc("blogPost", { body: block }), doc("legalPage", { body: block }), doc("playbookChapter", { content: block }));
        await run(documents, true);
        expect(mocks.patch).not.toHaveBeenCalled();
        expect(log).toHaveBeenCalledWith("\nMigration completed. 0 document(s) patched.");
    });
    it("preserves translations, array order, keys, references and non-copy values in nested fields", async () => {
        const documents = [
            doc("siteSettings", { logo: image, logoAlt: image, areaServed: ["Utah", localized], businessHours: [{ _key: "mon", day: "Monday", hours: "9–5", closed: false }] }),
            doc("homePage", { stats: [{ _key: "stat", label: "Clients", value: 20 }], bentoGridBackgroundImage: image, ctaBackgroundImage: image, competitorFeatures: ["Old"], unionFeatures: [localized, "New"], nationwideFeatures: [{ _key: "reach", title: "Nationwide", description: "Remote service" }] }),
            doc("service", { features: ["F"], faq: [{ _key: "faq", question: "Q", answer: "A" }], comparisonPoints: [{ feature: "Fast", included: true }], roadmap: [{ title: "Start", description: "Call", order: 1 }], eligibilityPros: ["Yes"], eligibilityCons: ["No"], trustSignals: ["Credential"], videoThumbnail: image, schema_faq: [{ question: "Q", answer: "A" }], problemAgitation: { title: "Problem", description: "Context", untouched: 42 } }),
            doc("product", { testimonialBackgroundImage: image, videoThumbnail: image, features: ["Feature"], learningObjectives: [{ title: "Learn", description: "Practice" }] }),
            doc("teamMember", { image, tags: ["Team"], certifications: ["CPA", localized] }),
            doc("contactSettings", { heroStats: { responseTime: "One day", count: 2 }, founder: { title: "Founder", quote: "Welcome", credentials: ["CPA"] }, officeHours: [{ day: "Monday", hours: "9–5" }], alternativeCTA: { title: "Call", subtitle: "Today", href: "/contact" } }),
            doc("industryVertical", { heroImage: image, keywordCluster: ["Tax"], painPoints: ["Cost"], stats: [{ label: "Saved", value: "$5" }] }),
            doc("playbookChapter", { keyTakeaways: ["Learn"], tools: ["Calculator"], videoThumbnail: image }),
            doc("comparisonTable", { features: [{ _key: "compare", featureName: "Price", unionValue: "Included", competitorValues: ["Extra", localized], score: 10 }] }),
            doc("blogPost", { faqItems: [{ question: "Q", answer: "A" }] }),
            doc("caseStudy", { metrics: [{ label: "Savings", before: "$0", after: "$10", ratio: 10 }] }),
            doc("servicesPage", { ctaBackgroundImage: image }),
            doc("shopSettings", { faq: [{ question: "Q", answer: "A" }], recoveryCTA: { title: "Return", subtitle: "Finish", buttonText: "Buy", href: "/shop" }, heroSlides: [{ _key: "slide", alt: "Cover", asset: image.asset }] }),
            doc("teamPage", { values: [{ title: "Trust", description: "Care" }], hiringBenefits: ["Flexible"], ctaBackgroundImage: image }),
            doc("playbook", { coverImage: image }),
        ];
        await run(documents, true);
        expect(mocks.commit).toHaveBeenCalledTimes(documents.length);
        const patches = new Map(mocks.patch.mock.calls.map(([id], index) => [id, mocks.set.mock.calls[index][0]]));
        expect(patches.get("fixture-siteSettings")).toEqual({
            logo: { ...image, alt: { en: image.alt } }, logoAlt: { ...image, alt: { en: image.alt } },
            areaServed: [{ en: "Utah" }, localized], businessHours: [{ _key: "mon", day: { en: "Monday" }, hours: { en: "9–5" }, closed: false }],
        });
        expect(patches.get("fixture-service")).toMatchObject({
            faq: [{ _key: "faq", question: { en: "Q" }, answer: { en: "A" } }],
            problemAgitation: { title: { en: "Problem" }, description: { en: "Context" }, untouched: 42 },
        });
        expect(patches.get("fixture-comparisonTable")).toEqual({ features: [{ _key: "compare", featureName: { en: "Price" }, unionValue: { en: "Included" }, competitorValues: [{ en: "Extra" }, localized], score: 10 }] });
        expect(patches.get("fixture-contactSettings")).toMatchObject({ founder: { title: { en: "Founder" }, quote: { en: "Welcome" }, credentials: [{ en: "CPA" }] } });
        // Applying the resulting documents a second time must produce no mutations.
        const migrated = documents.map(item => ({ ...item, ...patches.get(item._id) }));
        vi.resetModules();
        mocks.patch.mockClear();
        mocks.set.mockClear();
        log.mockClear();
        await run(migrated, true);
        expect(mocks.patch).not.toHaveBeenCalled();
    });
    it("localizes SEO while retaining structured and already translated data", async () => {
        await run([doc("legalPage", { seo: { metaTitle: "Legal", metaDescription: localized, keywords: ["Tax", localized, 17], noIndex: true, openGraphImage: image } })], true);
        expect(mocks.set).toHaveBeenCalledWith({ seo: { metaTitle: { en: "Legal" }, metaDescription: localized, keywords: [{ en: "Tax" }, localized, 17], noIndex: true, openGraphImage: image } });
    });
    it("leaves malformed optional fields untouched instead of dropping data", async () => {
        await run([
            doc("siteSettings", { logo: null, logoAlt: { asset: image.asset }, areaServed: null, businessHours: [null, 3, ["legacy"], { _key: "empty" }] }),
            doc("service", { seo: null, faq: "legacy", problemAgitation: null }),
            doc("contactSettings", { heroStats: {}, founder: {}, alternativeCTA: {} }),
            doc("shopSettings", { recoveryCTA: null, heroSlides: null }),
            doc("comparisonTable", { features: [null, 1, {}, { featureName: localized }] }),
            doc("playbook", { seo: { keywords: null }, coverImage: { alt: localized } }),
        ], true);
        expect(mocks.patch).not.toHaveBeenCalled();
    });
    it("stops before writing if the backup fails", async () => {
        const error = new Error("Backup failed");
        mocks.backup.mockRejectedValueOnce(error);
        await run([doc("service", { title: "Legacy" })], true);
        expect(mocks.failure).toHaveBeenCalledWith(error);
        expect(mocks.patch).not.toHaveBeenCalled();
    });
    it("stops on a revision conflict without overwriting later documents", async () => {
        const error = new Error("Revision conflict");
        mocks.commit.mockRejectedValueOnce(error);
        await run([doc("service", { title: "Legacy" }), doc("product", { title: "Later" })], true);
        expect(mocks.failure).toHaveBeenCalledWith(error);
        expect(mocks.patch).toHaveBeenCalledExactlyOnceWith("fixture-service");
        expect(log.mock.calls.some(args => String(args[0]).includes("Migration completed."))).toBe(false);
    });
    it("refuses apply without target confirmation or authentication", async () => {
        vi.spyOn(process, "argv", "get").mockReturnValue(["node", "migration", "--apply"]);
        await expect(import("./migrate-schemas-i18n")).rejects.toThrow("Application requires");
        expect(mocks.createClient).not.toHaveBeenCalled();
        vi.resetModules();
        vi.stubEnv("SANITY_AUTH_TOKEN", "");
        vi.spyOn(process, "exit").mockImplementation(() => { throw new Error("exit"); });
        await run([doc("service", { title: "Legacy" })], true);
        expect(process.exit).toHaveBeenCalledWith(1);
        expect(mocks.createClient).not.toHaveBeenCalled();
    });
    it("loads local overrides without reading real environment files", async () => {
        mocks.exists.mockReturnValue(true);
        mocks.read.mockImplementation((file: string) => file.endsWith(".env.local")
            ? 'NEXT_PUBLIC_SANITY_DATASET="local-fixture"\nSANITY_AUTH_TOKEN=\'synthetic=token\' # comment'
            : "# fixture only\n\nignored\nNEXT_PUBLIC_SANITY_PROJECT_ID=env-fixture");
        await run([]);
        expect(mocks.createClient).toHaveBeenCalledWith(expect.objectContaining({ projectId: "env-fixture", dataset: "local-fixture", token: "synthetic=token" }));
        expect(mocks.backup).not.toHaveBeenCalled();
    });
});
