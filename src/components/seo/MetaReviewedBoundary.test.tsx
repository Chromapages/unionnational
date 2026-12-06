import { createHash } from "node:crypto";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MetaReviewedBoundary, MetaTrackingProvider, mustIsolateMetaLocation } from "./MetaReviewedBoundary";
import { MetaReviewedPage } from "./MetaReviewedPage";
import type { MetaClientConfig } from "@/lib/analytics/meta-config";
const mocks = vi.hoisted(() => ({
    loaded: null as string | null, consent: "granted", locale: "en", isolate: vi.fn(),
    config: null as MetaClientConfig | null, draft: false, approved: vi.fn(),
}));
vi.mock("next-intl", () => ({ useLocale: () => mocks.locale }));
vi.mock("next/headers", () => ({ draftMode: async () => ({ isEnabled: mocks.draft }) }));
vi.mock("@/lib/analytics/meta-consent", () => ({ getMetaConsentStatus: () => mocks.consent }));
vi.mock("@/lib/analytics/meta-config", () => ({ getMetaClientConfig: () => mocks.config, isMetaPageApproved: mocks.approved }));
vi.mock("./MetaPixel", () => ({
    getMetaLoadedPath: () => mocks.loaded, isolateMetaDocument: mocks.isolate,
    subscribeMetaDocument: () => () => {},
    MetaPixel: ({ reviewedPath }: { reviewedPath: string }) => <span data-testid="pixel" data-path={reviewedPath} />,
}));
const config: MetaClientConfig = { origin: "https://example.test", pixelId: "123456", campaigns: [], referrerOrigins: [],
    approvedPageKeys: ["/en/about", "/en/blog/profit-versus-cash-flow", "/es/about"] };
beforeEach(() => {
    mocks.loaded = null; mocks.consent = "granted"; mocks.locale = "en"; mocks.config = config; mocks.draft = false;
    mocks.isolate.mockReset(); mocks.approved.mockReset().mockReturnValue(true);
});
afterEach(cleanup);
describe("reviewed Meta document isolation", () => {
    it("does not isolate a clean document, but rejects unsafe destinations once tracking loaded", () => {
        expect(mustIsolateMetaLocation(config, "https://example.test/client-intake")).toBe(false);
        mocks.loaded = "/en/about";
        for (const url of ["https://example.test/client-intake", "https://example.test/en/about?email=private", "https://other.test/en/about"]) {
            expect(mustIsolateMetaLocation(config, url)).toBe(true);
        }
        expect(mustIsolateMetaLocation(config, "https://example.test/en/about")).toBe(false);
        expect(mustIsolateMetaLocation(config, "https://example.test/es/about")).toBe(false);
        expect(mustIsolateMetaLocation(config, "https://example.test/en/blog/profit-versus-cash-flow")).toBe(true);
        mocks.consent = "unavailable";
        expect(mustIsolateMetaLocation(config, "https://example.test/en/blog/profit-versus-cash-flow")).toBe(false);
        mocks.loaded = "/en/blog/profit-versus-cash-flow";
        mocks.consent = "granted";
        expect(mustIsolateMetaLocation(config, "https://example.test/en/blog/profit-versus-cash-flow")).toBe(false);
    });
    it.each([true, false])("mounts a pixel only with approved page content: %s", approved => {
        render(<MetaTrackingProvider config={config}><MetaReviewedBoundary pathname="/en/about" approved={approved}>Page content</MetaReviewedBoundary></MetaTrackingProvider>);
        expect(screen.getByText("Page content")).toBeInTheDocument();
        expect(screen.queryByTestId("pixel") !== null).toBe(approved);
        expect(mocks.isolate).not.toHaveBeenCalled();
    });
    it("never mounts a pixel when the provider configuration is absent", () => {
        render(<MetaTrackingProvider config={null}><MetaReviewedBoundary pathname="/en/about" approved>Page content</MetaReviewedBoundary></MetaTrackingProvider>);
        expect(screen.getByText("Page content")).toBeInTheDocument();
        expect(screen.queryByTestId("pixel")).not.toBeInTheDocument();
    });
    it.each(["en", "es"])("hides unreviewed content in a contaminated document and requests isolation (%s)", locale => {
        mocks.loaded = "/en/about"; mocks.locale = locale;
        render(<MetaTrackingProvider config={config}><MetaReviewedBoundary pathname="/en/about" approved={false}>Unreviewed content</MetaReviewedBoundary></MetaTrackingProvider>);
        expect(screen.queryByText("Unreviewed content")).not.toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent(locale === "es" ? "Página no disponible" : "Page unavailable");
        expect(mocks.isolate).toHaveBeenCalledWith(window.location.href);
    });
    it("avoids a reload loop when consent storage is unavailable and keeps server output deterministic", () => {
        mocks.loaded = "/en/about"; mocks.consent = "unavailable";
        const tree = <MetaTrackingProvider config={config}><MetaReviewedBoundary pathname="/en/about" approved={false}>Unreviewed content</MetaReviewedBoundary></MetaTrackingProvider>;
        expect(renderToString(tree)).toContain("Unreviewed content");
        render(tree);
        expect(screen.getByRole("status")).toBeInTheDocument();
        expect(mocks.isolate).not.toHaveBeenCalled();
    });
});
async function proof(node: ReactNode) {
    if (!isValidElement(node) || typeof node.type !== "function") throw new Error("Expected review proof component");
    return await (node.type as (props: unknown) => Promise<ReactElement<{ approved: boolean }>>)(node.props);
}
describe("server-owned content review", () => {
    it("returns ordinary content when configuration or page approval is absent", () => {
        mocks.config = null;
        expect(MetaReviewedPage({ pathname: "/en/about", children: "Content" })).toBe("Content");
        mocks.config = config;
        expect(MetaReviewedPage({ pathname: "/en/contact", children: "Content" })).toBe("Content");
    });
    it("marks explicitly excluded content unapproved without consulting draft state", () => {
        const node = MetaReviewedPage({ pathname: "/en/about", excluded: true, children: "Content" }) as ReactElement<{ approved: boolean }>;
        expect(node.type).toBe(MetaReviewedBoundary);
        expect(node.props.approved).toBe(false);
        expect(mocks.approved).not.toHaveBeenCalled();
    });
    it("hashes the exact rendered content before checking approval", async () => {
        const content = { title: "Reviewed title", body: ["Approved paragraph"] };
        const result = await proof(MetaReviewedPage({ pathname: "/en/about", content, children: "Content" }));
        expect(mocks.approved).toHaveBeenCalledWith("/en/about", createHash("sha256").update(JSON.stringify(content), "utf8").digest("hex"));
        expect(result.props.approved).toBe(true);
    });
    it("handles pages without digest content and refuses draft previews", async () => {
        mocks.approved.mockReturnValue(false);
        expect((await proof(MetaReviewedPage({ pathname: "/en/about", children: "Content" }))).props.approved).toBe(false);
        expect(mocks.approved).toHaveBeenCalledWith("/en/about", undefined);
        mocks.approved.mockClear(); mocks.draft = true;
        expect((await proof(MetaReviewedPage({ pathname: "/en/about", content: {}, children: "Content" }))).props.approved).toBe(false);
        expect(mocks.approved).not.toHaveBeenCalled();
    });
});
