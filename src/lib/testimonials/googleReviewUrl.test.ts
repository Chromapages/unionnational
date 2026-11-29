import { describe, expect, it } from "vitest";
import { isGoogleReviewUrl } from "./googleReviewUrl";

const listing = "https://www.google.com/maps?place_id=ChIJ2-O-k5KaTYcRGjTyVDLXczw&q=place_id%3AChIJ2-O-k5KaTYcRGjTyVDLXczw";

describe("isGoogleReviewUrl", () => {
    it.each([
        listing,
        "https://www.google.com/maps?cid=123&place_id=ChIJ2-O-k5KaTYcRGjTyVDLXczw",
        "https://maps.google.com/maps?q=place_id%3AChIJ2-O-k5KaTYcRGjTyVDLXczw",
        "https://www.google.com/maps/place/Union+National+Tax/data=!4m1!1s0x123:0x456",
        "https://www.google.com/maps/reviews/data=!4m1!1sreview-id",
    ])("accepts a direct source: %s", source => {
        expect(isGoogleReviewUrl(source)).toBe(true);
    });

    it.each([
        undefined,
        {},
        ` ${listing}`,
        listing.replace("https:", "http:"),
        listing.replace("www.google.com", "www.google.com.evil.example"),
        listing.replace("www.google.com", "www.google.com@evil.example"),
        listing.replace("www.google.com", "user:secret@www.google.com"),
        listing.replace("www.google.com", "www.google.com:8443"),
        "https://www.google.com/maps?q=Union+National+Tax",
        "https://www.google.com/maps/search/Union+National+Tax",
        "https://www.google.com/maps/place/",
        "https://www.google.com/",
        "https://www.google.com/url?q=https://example.com",
        "https://maps.app.goo.gl/abc",
    ])("rejects an unsupported or misleading source: %s", source => {
        expect(isGoogleReviewUrl(source)).toBe(false);
    });
});
