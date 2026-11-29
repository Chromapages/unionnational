import { describe, expect, it, vi } from "vitest";

vi.mock("sanity", () => ({ defineField: (field: unknown) => field, defineType: (schema: unknown) => schema }));
vi.mock("next-sanity", () => ({ defineQuery: (query: string) => query }));
import { SERVICE_QUERY, SERVICES_QUERY } from "../lib/queries/service-queries";
import { legalPage } from "./legalPage";
import { siteSettings } from "./siteSettings";
import { playbookChapter } from "./playbookChapter";
import { playbook } from "./playbook";
import { service } from "./service";
import { servicePage } from "./servicePage";
import { servicesPage } from "./servicesPage";

describe("public CMS authoring boundaries", () => {
    it("keeps SEO fields on service pages and the directory, not catalog records", () => {
        expect(service.groups?.map(group => group.name)).not.toContain("seo");
        const catalogFields = service.fields.map(field => field.name);
        for (const field of ["seo", "targetKeyword", "schema_faq"]) {
            expect(catalogFields).not.toContain(field);
        }
        expect(servicePage.fields.some(field => field.name === "seo")).toBe(true);
        expect(servicePage.fields.some(field => field.name === "faqSection")).toBe(true);
        expect(servicesPage.fields.some(field => field.name === "seo")).toBe(true);
    });

    it("keeps strategy video authoring on service landing pages, not catalog records", () => {
        const catalogFields = service.fields.map(field => field.name);
        for (const field of ["videoFile", "strategyVideoUrl", "videoThumbnail"]) {
            expect(catalogFields).not.toContain(field);
        }
        expect(servicePage.fields.find(field => field.name === "video")).toMatchObject({
            fields: expect.arrayContaining([expect.objectContaining({ name: "url" }), expect.objectContaining({ name: "poster" })]),
        });
    });

    it("omits unused detail fields from the catalog schema and queries", () => {
        const catalogFields = service.fields.map(field => field.name);
        for (const field of [
            "heroHighlight", "heroTrustStats", "heroMicrocopy", "heroVisual", "fullDescription", "impactGoal",
            "roadmap", "pageSections", "eligibilityPros", "trustSignals", "targetAudience", "startingPrice",
        ]) {
            expect(catalogFields).not.toContain(field);
            expect(SERVICES_QUERY).not.toMatch(new RegExp(`\\b${field}\\b`));
            expect(SERVICE_QUERY).not.toMatch(new RegExp(`\\b${field}\\b`));
        }
        expect(catalogFields).toEqual(expect.arrayContaining([
            "title", "slug", "shortDescription", "icon", "category", "features", "isPopular", "showInOutcomes",
            "outcomesOrder", "isFlagship", "heroHeadline", "keyBenefit", "heroCta", "heroSecondaryCta", "faq", "accentColor",
        ]));
    });

    it("preserves landing sections and shared pricing references", () => {
        const pricingOffers = { name: "pricingOffers", type: "array", of: [{ type: "reference", to: [{ type: "pricingTier" }] }] };
        expect(service.fields.find(field => field.name === "pricingOffers")).toMatchObject(pricingOffers);
        expect(servicePage.fields.map(field => field.name)).toEqual(expect.arrayContaining([
            "hero", "eligibility", "comparison", "process", "included", "video", "faqSection", "closing",
        ]));
        expect(servicePage.fields.map(field => field.name)).not.toContain("proof");
        for (const [section, retired] of [["hero", ["visual", "trustItems", "microcopy"]], ["included", ["pricing"]], ["faqSection", ["eyebrow"]]] as const) {
            const definition = servicePage.fields.find(field => field.name === section);
            if (!definition || !("fields" in definition) || !definition.fields) throw new Error(`Missing landing section ${section}`);
            for (const name of retired) expect(definition.fields.map(field => field.name)).not.toContain(name);
        }
        expect(servicePage.fields.find(field => field.name === "included")).toMatchObject({
            fields: expect.arrayContaining([expect.objectContaining(pricingOffers)]),
        });
        expect(servicePage.fields.find(field => field.name === "eligibility")).toMatchObject({
            fields: expect.arrayContaining([expect.objectContaining({ name: "items", type: "array" })]),
        });
    });

    it("does not offer confidential review notes or reviewer identity fields in public documents", () => {
        expect(legalPage.fields.map(field => field.name)).not.toContain("reviewNotes");
        expect(siteSettings.fields.map(field => field.name)).not.toEqual(expect.arrayContaining(["credentialVerifiedBy", "contactDetailsVerifiedBy", "socialLinksVerifiedBy", "legalContentVerifiedBy"]));
        expect(siteSettings.fields.map(field => field.name)).toEqual(expect.arrayContaining(["credentialVerified", "contactDetailsVerified", "socialLinksVerified", "legalContentVerified"]));
    });

    it("models guidance as marketing capture and PDF assets as public resources", () => {
        expect(playbookChapter.fields.map(field => field.name)).not.toContain("gatedContent");
        const prompt = playbookChapter.fields.find(field => field.name === "isGated");
        expect(prompt?.title).toBe("Show Guidance Request");
        expect(prompt?.description).toContain("chapter remains public");
        const resource = playbook.fields.find(field => field.name === "gatedPdf");
        expect(resource?.title).toBe("Public PDF Resource");
        expect(resource?.description).toContain("does not promise email delivery");
    });
});
