import type { AnchorHTMLAttributes } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CookieConsentBanner } from "./CookieConsentBanner";
import { MetaConsentControls } from "./MetaConsentControls";
const mocks = vi.hoisted(() => ({
    choice: null as boolean | null, path: "/", config: true as boolean | { contactLeadEnabled: true; publicFormLeads?: true }, draft: false,
    tracking: vi.fn(), metaStatus: "undecided", metaSave: vi.fn(), loaded: false, isolate: vi.fn(),
}));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({ usePathname: () => mocks.path, Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/components/seo/MetaReviewedBoundary", () => ({ useMetaConfig: () => mocks.config }));
vi.mock("@/components/contact/ContactDraftNavigation", () => ({ useContactDraftNavigation: () => ({ getProtection: () => ({ kind: mocks.draft ? "draft" : "none" }) }) }));
vi.mock("@/lib/analytics/privacy", () => ({ getTrackingChoice: () => mocks.choice, subscribeTrackingChoice: () => () => {}, setTrackingChoice: mocks.tracking }));
vi.mock("@/lib/analytics/meta-consent", () => ({ getMetaConsentStatus: () => mocks.metaStatus, getMetaLeadGrant: () => null, getMetaFormGrant: () => null, getMetaExpansionGrant: () => null, subscribeMetaConsent: () => () => {}, setMetaConsent: mocks.metaSave }));
vi.mock("@/components/seo/MetaPixel", () => ({ getMetaLoadedPath: () => mocks.loaded ? "/" : null, isolateMetaDocument: mocks.isolate }));
beforeEach(() => {
    mocks.choice = null; mocks.path = "/"; mocks.config = true; mocks.draft = false;
    mocks.tracking.mockReset(); mocks.metaSave.mockReset().mockReturnValue("saved"); mocks.isolate.mockReset();
    mocks.metaStatus = "default"; mocks.loaded = false;
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("tracking choices", () => {
    it("discloses public forms and requests separate permission even with existing consent", () => {
        mocks.config = { contactLeadEnabled: true, publicFormLeads: true };
        mocks.metaStatus = "granted";
        render(<MetaConsentControls />);
        expect(screen.getByText("formsDescription")).toBeVisible();
        expect(screen.getByRole("status")).toHaveTextContent("formsOff");
        fireEvent.click(screen.getByRole("button", { name: "allow" }));
        expect(mocks.metaSave).toHaveBeenCalledWith(true, true, false, true);
    });
    it("opts out of Meta only for Essential Only, never opts in from the banner", () => {
        render(<CookieConsentBanner />);
        expect(screen.queryByText(/metaDefault/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "acceptAll" }));
        expect(mocks.tracking).toHaveBeenLastCalledWith(true);
        expect(mocks.metaSave).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "essentialOnly" }));
        expect(mocks.tracking).toHaveBeenLastCalledWith(false);
        expect(mocks.metaSave).toHaveBeenLastCalledWith(false);
    });
    it("uses the non-Meta label and suppresses decided or floating Contact notices", () => {
        mocks.config = false;
        const view = render(<CookieConsentBanner />);
        expect(screen.getByRole("button", { name: "acceptAll" })).toBeVisible();
        mocks.path = "/contact";
        view.rerender(<CookieConsentBanner />);
        expect(view.container).toBeEmptyDOMElement();
        mocks.path = "/";
        mocks.choice = false;
        view.rerender(<CookieConsentBanner />);
        expect(view.container).toBeEmptyDOMElement();
    });
    it.each([true, false])("returns inline consent focus to the correct Contact area (draft=%s)", draft => {
        mocks.draft = draft; mocks.path = "/contact";
        render(<div data-contact-scope><div tabIndex={-1} data-contact-stage>Stage</div><div tabIndex={-1} data-contact-intro>Intro</div><CookieConsentBanner placement="contact-inline" /></div>);
        fireEvent.click(screen.getByRole("button", { name: "essentialOnly" }));
        expect(screen.getByText(draft ? "Stage" : "Intro")).toHaveFocus();
    });
    it("measures floating notices and removes its inset and observers on unmount", () => {
        let resize!: ResizeObserverCallback;
        const disconnect = vi.fn();
        vi.stubGlobal("ResizeObserver", class {
            constructor(fn: ResizeObserverCallback) { resize = fn; }
            observe = vi.fn();
            disconnect = disconnect;
        });
        vi.spyOn(window, "getComputedStyle").mockReturnValue({ position: "fixed", bottom: "16px" } as CSSStyleDeclaration);
        const view = render(<CookieConsentBanner />);
        expect(document.documentElement.style.getPropertyValue("--floating-cookie-inset")).toBe("16px");
        Object.defineProperty(screen.getByRole("region"), "offsetHeight", { value: 100 });
        resize([], {} as ResizeObserver);
        expect(document.documentElement.style.getPropertyValue("--floating-cookie-inset")).toBe("116px");
        fireEvent.resize(window);
        view.unmount();
        expect(disconnect).toHaveBeenCalledOnce();
        expect(document.documentElement.style.getPropertyValue("--floating-cookie-inset")).toBe("");
    });
});
describe("separate Meta preference controls", () => {
    it("stays absent without configuration and presents persisted status when configured", () => {
        mocks.config = false;
        const view = render(<MetaConsentControls />);
        expect(view.container).toBeEmptyDOMElement();
        mocks.config = true; mocks.metaStatus = "granted";
        view.rerender(<MetaConsentControls />);
        expect(screen.getByRole("status")).toHaveTextContent("enabled");
        expect(screen.getByRole("link", { name: "privacyPolicy" })).toHaveAttribute("href", "/legal/privacy-policy");
        fireEvent.click(screen.getByRole("button", { name: "deny" }));
        expect(mocks.metaSave).toHaveBeenCalledWith(false, false);
        expect(mocks.isolate).not.toHaveBeenCalled();
    });
    it.each(["default", "granted"])("does not prompt to enable active Meta measurement: %s", status => {
        mocks.metaStatus = status;
        render(<MetaConsentControls />);
        expect(screen.queryByRole("button", { name: "allow" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "deny" })).toBeEnabled();
    });
    it.each([
        ["denied", "saved", true, true], ["denied", "unsaved", true, false], ["denied", "saved", false, false],
    ] as const)("isolates a loaded document only for a newly saved grant: %s/%s/%s", (prior, saved, loaded, isolate) => {
        mocks.metaStatus = prior; mocks.metaSave.mockReturnValue(saved); mocks.loaded = loaded;
        render(<MetaConsentControls />);
        fireEvent.click(screen.getByRole("button", { name: "allow" }));
        expect(mocks.metaSave).toHaveBeenCalledWith(true, false);
        expect(mocks.isolate).toHaveBeenCalledTimes(isolate ? 1 : 0);
        if (saved === "unsaved") expect(screen.getByRole("alert")).toHaveTextContent("unavailable");
    });
    it("explains unavailable storage", () => {
        mocks.metaStatus = "unavailable";
        render(<MetaConsentControls />);
        expect(screen.getByRole("alert")).toHaveTextContent("unavailable");
    });
    it.each(["default", "granted"])("requires fresh consent for Contact Lead from %s", status => {
        mocks.config = { contactLeadEnabled: true }; mocks.metaStatus = status;
        render(<MetaConsentControls />);
        expect(screen.getByText("leadDescription")).toBeVisible();
        expect(screen.getByRole("status")).toHaveTextContent("leadOff");
        fireEvent.click(screen.getByRole("button", { name: "allow" }));
        expect(mocks.metaSave).toHaveBeenCalledWith(true, true);
    });
});
