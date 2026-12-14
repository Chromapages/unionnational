import { describe, expect, it, vi } from "vitest";

vi.mock("sanity", () => ({ defineField: (field: unknown) => field, defineType: (schema: unknown) => schema }));
import { testimonial } from "./testimonial";

const source = "https://www.google.com/maps?place_id=ChIJ2-O-k5KaTYcRGjTyVDLXczw";

function fieldValidator(name: string) {
    const field = testimonial.fields.find(field => field.name === name);
    if (!field || !("validation" in field)) throw new Error(`Missing validator for ${name}`);
    const custom = vi.fn();
    (field.validation as (rule: unknown) => unknown)({ custom });
    return custom.mock.calls[0][0];
}

describe("testimonial schema", () => {
    it("has unique field names and preserves the existing outcome type", () => {
        const names = testimonial.fields.map(field => field.name);
        expect(new Set(names).size).toBe(names.length);
        expect(testimonial.fields.filter(field => field.name === "outcome")).toMatchObject([
            { name: "outcome", type: "localizedString" },
        ]);
    });

    it("requires an outcome only for case studies", () => {
        const outcome = testimonial.fields.find(field => field.name === "outcome")!;
        const custom = vi.fn();
        (outcome.validation as (rule: unknown) => unknown)({ custom });
        const validate = custom.mock.calls[0][0];
        expect(validate(undefined, { parent: { format: "quote" } })).toBe(true);
        expect(validate({ en: "  " }, { parent: { format: "case-study" } })).toBe("Case studies require an Outcome field.");
        expect(validate({ en: "Clearer planning" }, { parent: { format: "case-study" } })).toBe(true);
    });

    it("accepts a sourced quote without verified client, role, or company fields", () => {
        const parent = { format: "quote", googleReviewUrl: source };
        for (const field of ["clientTitle", "clientCompany"]) {
            expect(fieldValidator(field)(undefined, { parent })).toBe(true);
        }
        expect(fieldValidator("googleReviewUrl")(source)).toBe(true);
        expect(fieldValidator("googleReviewUrl")(undefined)).toBe(true);
    });

    it("rejects unsupported sources and does not let one bypass attribution", () => {
        const invalidSource = "https://www.google.com.evil.example/maps/place/Somewhere";
        expect(fieldValidator("googleReviewUrl")(invalidSource)).toMatch(/direct HTTPS Google Maps/);
        const validate = fieldValidator("clientCompany");
        expect(validate(undefined, { parent: { format: "quote", googleReviewUrl: invalidSource, verifiedClient: false } })).toMatch(/before publishing/);
        expect(validate(undefined, { parent: { format: "quote", clientTitle: { _type: "localizedString" }, clientCompany: "Acme" } })).toMatch(/before publishing/);
    });

    it("keeps legacy role/company, explicit verification, and case-study attribution valid", () => {
        const validate = fieldValidator("clientTitle");
        for (const parent of [
            { format: "quote", clientTitle: { en: "Owner" }, clientCompany: "Acme" },
            { format: "quote", verifiedClient: true },
            { format: "case-study" },
        ]) {
            expect(validate(undefined, { parent })).toBe(true);
        }
    });
});
