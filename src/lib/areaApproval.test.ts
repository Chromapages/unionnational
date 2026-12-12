import { describe, expect, it } from "vitest";
import type { Area } from "./areas";
import { areaSnapshot, isAreaApproved } from "./areaApproval";

const area: Area = {
    key: "lehi", locale: "en", slug: "tax-services-lehi", kind: "city", name: "Lehi",
    county: "Utah County", title: "Lehi tax support", description: "Tax services in Lehi",
    heading: "Lehi services", intro: "Introduction", localHeading: "Local questions",
    localText: "Local details", cities: [], nearby: ["utah-county"],
    faqs: [{ question: "Where?", answer: "Orem" }],
};

describe("Area approval", () => {
    const approval = areaSnapshot(area);
    it("ignores Sanity metadata and absent empty lists", () => {
        const doc = { ...area, _rev: "updated", faqs: [{ ...area.faqs[0], _key: "abc" }] };
        expect(isAreaApproved(doc, approval)).toBe(true);
        expect(areaSnapshot({ ...area, cities: undefined })).toBe(approval);
    });

    it("requires explicit approval for each translation, content edit and destination", () => {
        expect(isAreaApproved(area, undefined)).toBe(false);
        expect(isAreaApproved(area, true)).toBe(false);
        expect(isAreaApproved({ ...area, locale: "es" }, approval)).toBe(false);
        expect(isAreaApproved({ ...area, faqs: [{ question: "Where?", answer: "Elsewhere" }] }, approval)).toBe(false);
        expect(isAreaApproved({ ...area, nearby: [] }, approval)).toBe(false);
        expect(isAreaApproved({ ...area, resource: { label: "Utah", url: "https://utah.gov" } }, approval)).toBe(false);
    });
});
