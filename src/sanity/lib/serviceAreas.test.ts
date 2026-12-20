import { afterEach, describe, expect, it, vi } from "vitest";
import { areaDrafts } from "@/data/areaDrafts";
import { areaLanguages } from "@/lib/areas";
import { areaSnapshot } from "@/lib/areaApproval";
import { eligibleAreas } from "./serviceAreas";

vi.mock("server-only", () => ({}));
const cms = vi.hoisted(() => ({ fetch: vi.fn(), withConfig: vi.fn(), getEnv: vi.fn() }));
vi.mock("./client", () => ({ client: cms }));
vi.mock("@/lib/config/env", () => ({ getEnv: cms.getEnv }));

describe("Service area publication", () => {
    const pilot = areaDrafts[0];
    const approved = { ...pilot, approval: areaSnapshot(pilot) };

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.resetAllMocks();
    });

    async function load(mode: "production" | "development", preview: string) {
        vi.resetModules();
        vi.stubEnv("NODE_ENV", mode);
        vi.stubEnv("UNT_AREA_PREVIEW", preview);
        cms.withConfig.mockReturnValue(cms);
        return import("./serviceAreas");
    }

    it.each([["production", "1"], ["development", "0"]] as const)(
        "uses only approved published content in %s with preview=%s", async (mode, preview) => {
            const { getAreas } = await load(mode, preview);
            cms.fetch.mockResolvedValue([approved, { ...approved, _id: "versions.release.pilot" }, areaDrafts[1]]);
            expect(await getAreas()).toEqual([pilot]);
            expect(cms.withConfig).toHaveBeenCalledWith({ perspective: "published", useCdn: false });
            expect(cms.getEnv).not.toHaveBeenCalled();
        },
    );

    it("does not substitute local drafts when published content is unavailable", async () => {
        const { getAreas } = await load("production", "0");
        cms.fetch.mockResolvedValue(null);
        expect(await getAreas()).toEqual([]);
    });

    it("uses local content offline only in development preview", async () => {
        const { getAreas } = await load("development", "1");
        expect(await getAreas()).toEqual(areaDrafts);
        expect(cms.withConfig).not.toHaveBeenCalled();
    });

    it("previews uncached CMS edits without hiding translations or reviving invalid drafts", async () => {
        const { getAreas } = await load("development", "1");
        cms.getEnv.mockReturnValue("test-only");
        const edit = { ...pilot, title: "Preview edit" };
        cms.fetch.mockResolvedValue([edit, { ...areaDrafts[1], heading: "" }]);
        const areas = await getAreas();
        expect(cms.withConfig).toHaveBeenCalledWith(expect.objectContaining({ perspective: "drafts", useCdn: false }));
        expect(cms.fetch).toHaveBeenCalledWith(expect.any(String), {}, { cache: "no-store" });
        expect(areas).toContainEqual(edit);
        expect(areas).not.toContainEqual(pilot);
        expect(areas).not.toContainEqual(areaDrafts[1]);
        expect(areas).toContainEqual(expect.objectContaining({ key: pilot.key, locale: "es" }));
    });

    it("pairs all 17 private English and Spanish previews without publishing them", () => {
        expect(eligibleAreas(areaDrafts)).toEqual([]);
        const preview = eligibleAreas(areaDrafts, true);
        expect(preview).toHaveLength(34);
        for (const { key } of preview) {
            expect(areaLanguages(preview, key)).toEqual({
                en: `/en/tax-services-${key}`,
                es: `/es/servicios-de-impuestos-${key}`,
            });
        }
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
