import { describe, expect, it } from "vitest";
import { getClientResults, type ClientResultSource } from "./clientResults";

const translate = (key: string) => ({
    "featuredResult": "Featured result",
    "before": "Before",
    "after": "After",
    "outcome": "Outcome",
}[key] || key);

const googleReviewUrl = "https://www.google.com/maps?place_id=ChIJ2-O-k5KaTYcRGjTyVDLXczw&q=place_id%3AChIJ2-O-k5KaTYcRGjTyVDLXczw";

function quote(overrides: ClientResultSource = {}): ClientResultSource {
    return { _id: "google-quote", format: "quote", quote: "Helpful team.", clientName: "Avery Stone", ...overrides };
}

describe("client results data layer", () => {
    it("falls back to the curated structured case study when CMS data is missing", () => {
        const [featured] = getClientResults(translate, null);

        expect(featured).toMatchObject({
            id: "michael-torres",
            format: "case-study",
            eyebrowLabel: "Featured result",
        });
        if (featured.format !== "case-study") throw new Error("Featured result must be a case study");
        expect(featured.before).toBeTruthy();
        expect(featured.after).toBeTruthy();
        expect(featured.outcome).toBeTruthy();
    });

    it("includes a fully attributed quote in editor-defined order", () => {
        const results = getClientResults(translate, [{
            _id: "quote-1",
            format: "quote",
            displayOrder: 2,
            quote: "We finally have a plan we can act on.",
            clientName: "Avery Stone",
            clientTitle: "Owner",
            clientCompany: "Stoneworks LLC",
        }]);

        expect(results[1]).toMatchObject({
            id: "quote-1",
            format: "quote",
            order: 2,
            quoteText: "We finally have a plan we can act on.",
            name: "Avery Stone",
            attribution: { kind: "client", role: "Owner", company: "Stoneworks LLC" },
        });
    });

    it.each([undefined, "https://www.google.com/maps", "https://unapproved.test/maps/place/Union+National+Tax"])("rejects unsupported name-only attribution (%s)", url => {
        expect(getClientResults(translate, [quote({ googleReviewUrl: url })]).map(result => result.id)).toEqual(["michael-torres"]);
    });

    it("prefers Google attribution over verification, never infers client status, and preserves quote order", () => {
        const results = getClientResults(translate, [
            quote({ _id: "verified", verifiedClient: true, displayOrder: 3 }),
            quote({ googleReviewUrl, verifiedClient: true, isSpanishTranslation: true, displayOrder: 2 }),
            quote({ _id: "google-only", googleReviewUrl, displayOrder: 1 }),
        ]);
        expect(results.map(result => result.id)).toEqual(["michael-torres", "google-only", "google-quote", "verified"]);
        expect(results.slice(1)).toMatchObject([
            { attribution: { kind: "googleReview", url: googleReviewUrl, isSpanishTranslation: false } },
            { attribution: { kind: "googleReview", url: googleReviewUrl, isSpanishTranslation: true } },
            { attribution: { kind: "verifiedClient" } },
        ]);
    });

    it("keeps one complete featured case study ahead of quotes and does not reinterpret incomplete studies as quotes", () => {
        const complete = { format: "case-study", clientName: "Morgan", before: "Before", after: "After", outcome: "Outcome" } as const;
        const results = getClientResults(translate, [
            { ...complete, _id: "first", displayOrder: 1, verifiedClient: true },
            { ...complete, _id: "featured", isFeatured: true, displayOrder: 2 },
            { ...complete, _id: "incomplete", isFeatured: true, displayOrder: 0, after: "", googleReviewUrl, quote: "Do not render" },
            quote({ googleReviewUrl }),
        ]);
        expect(results.map(result => result.id)).toEqual(["featured", "google-quote"]);
    });
});
