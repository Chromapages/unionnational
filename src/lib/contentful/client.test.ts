import { describe, expect, it, vi } from "vitest";
vi.mock("contentful", () => ({ createClient: vi.fn(() => ({})) }));
import { appLocaleToContentful, getField, getLocalizedField, getLocalizedRichText, getLocalizedStringArray } from "./client";
describe("Contentful field localization", () => {
    it("maps application locales and falls back to English before the supplied default", () => {
        expect(appLocaleToContentful("en")).toBe("en-US");
        expect(appLocaleToContentful("es")).toBe("es-ES");
        expect(getLocalizedField({ "en-US": "Hello", "es-ES": "Hola" }, "es", "Fallback")).toBe("Hola");
        expect(getLocalizedField({ "en-US": "Hello" }, "es", "Fallback")).toBe("Hello");
        expect(getLocalizedField({}, "es", "Fallback")).toBe("Fallback");
        expect(getLocalizedField(undefined, "es", "Fallback")).toBe("Fallback");
        expect(getLocalizedField({ "en-US": 10, "es-ES": 0 }, "es", 20)).toBe(0);
        expect(getLocalizedField({ "en-US": "Hello", "es-ES": "" }, "es")).toBe("");
    });
    it("preserves rich text documents and returns empty arrays for missing collections", () => {
        const document = { nodeType: "document", content: [] };
        expect(getLocalizedRichText({ "en-US": document }, "es")).toBe(document);
        expect(getLocalizedRichText(undefined, "en")).toBeUndefined();
        expect(getLocalizedStringArray({ "en-US": ["One"], "es-ES": ["Uno"] }, "es")).toEqual(["Uno"]);
        expect(getLocalizedStringArray(undefined, "es")).toEqual([]);
        expect(getLocalizedStringArray({}, "en")).toEqual([]);
    });
    it("extracts the first nonlocalized field only when available", () => {
        expect(getField(undefined)).toBeUndefined();
        expect(getField({})).toBeUndefined();
        expect(getField({ first: 0, second: 1 })).toBe(0);
    });
});
