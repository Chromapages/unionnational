import { describe, expect, it } from "vitest";
import { getMetaClientConfig } from "./meta-config";

const approved = {
    META_TRACKING_ENABLED: "true",
    META_PRIVACY_APPROVED: "true",
    META_PROVIDER_SETTINGS_CONFIRMED: "true",
    META_PIXEL_ID: "100000000000001",
    META_APPROVED_ORIGIN: "https://example.test",
    META_APPROVED_PAGE_KEYS: "about, team",
};

describe("Meta activation gates", () => {
    it("defaults off and requires each gate to be exactly true", () => {
        expect(getMetaClientConfig({})).toBeNull();
        for (const key of ["META_TRACKING_ENABLED", "META_PRIVACY_APPROVED", "META_PROVIDER_SETTINGS_CONFIRMED"]) {
            for (const value of [undefined, "false", "True", "true "]) {
                expect(getMetaClientConfig({ ...approved, [key]: value })).toBeNull();
            }
        }
        expect(getMetaClientConfig(approved)).toEqual({ pixelId: "100000000000001", origin: "https://example.test", approvedPageKeys: ["about", "team"] });
    });

    it.each([undefined, "", "123\n", " 123", "123abc"])("rejects invalid pixel ID %j", pixelId => {
        expect(getMetaClientConfig({ ...approved, META_PIXEL_ID: pixelId })).toBeNull();
    });

    it.each([undefined, "", "home", "about,unknown", "about,"])("rejects invalid page approval %j", pages => {
        expect(getMetaClientConfig({ ...approved, META_APPROVED_PAGE_KEYS: pages })).toBeNull();
    });

    it.each([undefined, "not a URL", "http://example.test", "https://example.test/about", "https://example.test/?q=value", "https://user:pass@example.test"])(
        "rejects an invalid origin %j", origin => {
            expect(getMetaClientConfig({ ...approved, META_APPROVED_ORIGIN: origin, NODE_ENV: "development" })).toBeNull();
        },
    );

    it("allows HTTP loopback only in a local fixture environment", () => {
        const local = { ...approved, META_APPROVED_ORIGIN: "http://127.0.0.1:3417", META_APPROVED_PAGE_KEYS: "about" };
        expect(getMetaClientConfig({ ...local, NODE_ENV: "production" })).toBeNull();
        expect(getMetaClientConfig({ ...local, NODE_ENV: "development" })).toEqual({
            pixelId: local.META_PIXEL_ID, origin: local.META_APPROVED_ORIGIN, approvedPageKeys: ["about"],
        });
    });
});
