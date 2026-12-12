import { describe, expect, it, vi } from "vitest";
import { areaDrafts } from "@/data/areaDrafts";
import { areaLanguages } from "@/lib/areas";
import { areaSnapshot } from "@/lib/areaApproval";
import { eligibleAreas } from "./serviceAreas";

vi.mock("server-only", () => ({}));
vi.mock("./client", () => ({ client: {} }));

describe("Service area publication", () => {
    const pilot = areaDrafts[0];
    const approved = { ...pilot, approval: areaSnapshot(pilot) };

    it("keeps all 20 drafts and the extra Spanish fixture private", () => {
        expect(eligibleAreas(areaDrafts)).toEqual([]);
        expect(eligibleAreas(areaDrafts, true)).toHaveLength(21);
        expect(areaLanguages(areaDrafts, pilot.key)).toEqual({
            en: "/en/tax-services-salt-lake-county", es: "/es/servicios-de-impuestos-salt-lake-county",
        });
    });

    it("drops drafts, edits and invalid destinations and never guesses a translation", () => {
        const areas = eligibleAreas([approved, { ...approved, _id: "drafts.pilot" },
            { ...approved, intro: "Changed" }, { ...approved, slug: "contact" }]);
        expect(areas).toEqual([pilot]);
        expect(areaLanguages(areas, pilot.key)).toEqual({ en: "/en/tax-services-salt-lake-county" });
        expect(areaLanguages(areas)).toEqual({ en: "/en/areas-we-serve" });
        expect(eligibleAreas([{ ...pilot, resource: { label: "Unsafe", url: "javascript:alert(1)" } }], true)).toEqual([]);
    });

    it("does not pick a winner when a URL or translation key conflicts", () => {
        for (const duplicate of [{ ...pilot, key: "other" }, { ...pilot, slug: "tax-services-another" }]) {
            expect(eligibleAreas([approved, { ...duplicate, approval: areaSnapshot(duplicate) }])).toEqual([]);
        }
    });
});
