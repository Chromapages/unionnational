import { afterEach, describe, expect, it, vi } from "vitest";
import { trackFooterInteraction } from "./footerInteractions";
import { setTrackingChoice } from "./privacy";
import { dispatchGa4Hook } from "./ga4-client";

vi.mock("./ga4-client", () => ({ dispatchGa4Hook: vi.fn() }));

describe("Footer interaction privacy", () => {
    const browser = window as Window & { dataLayer?: unknown[] };
    afterEach(() => {
        window.history.replaceState({}, "", "/");
        window.localStorage.removeItem("unt-optional-tracking");
        delete browser.dataLayer;
        vi.clearAllMocks();
    });

    it.each([
        [false, "/en/areas-we-serve"],
        [true, "/es/book"],
        [true, "/en/areas-we-serve?email=example"],
    ] as const)("keeps the optional queue absent with consent %s on %s", (allowed, path) => {
        window.history.replaceState({}, "", path);
        setTrackingChoice(allowed);
        trackFooterInteraction("footer_contact_activate", "contact_page");
        expect(browser.dataLayer).toBeUndefined();
    });

    it("queues only stable identifiers on eligible pages and stops after withdrawal", () => {
        window.history.replaceState({}, "", "/es/areas-de-servicio?utm_source=example");
        setTrackingChoice(true);
        trackFooterInteraction("footer_resource_navigate", "faq", "resources");
        trackFooterInteraction("footer_legal_access", "privacy_policy");
        const expected = [
            { event: "footer_resource_navigate", destination_id: "faq", surface: "global_footer", category_id: "resources" },
            { event: "footer_legal_access", destination_id: "privacy_policy", surface: "global_footer" },
        ];
        expect(browser.dataLayer).toEqual(expected);
        expect(vi.mocked(dispatchGa4Hook).mock.calls).toEqual(expected.map(event => [event]));
        setTrackingChoice(false);
        trackFooterInteraction("footer_contact_activate", "contact_page");
        expect(browser.dataLayer).toEqual([]);
    });
});
