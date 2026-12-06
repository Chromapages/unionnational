import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatWidget } from "./ChatWidget";

const mocks = vi.hoisted(() => ({ path: "/en", allowed: true, loaded: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.path }));
vi.mock("@/components/privacy/TrackingPreferences", () => ({ useOptionalTracking: () => mocks.allowed }));
vi.mock("@/components/security/CspNonceProvider", () => ({ useCspNonce: () => "fixture-nonce" }));
vi.mock("@/lib/analytics/privacy", () => ({ markOptionalToolsLoaded: mocks.loaded }));
vi.mock("next/script", () => ({ default: ({ src, nonce, onLoad }: { src: string; nonce: string; onLoad: () => void }) =>
    <button data-src={src} data-nonce={nonce} onClick={onLoad}>Load chat script</button> }));

const observed = new Map<Element, IntersectionObserverCallback>();
const disconnect = vi.fn();
beforeEach(() => {
    mocks.path = "/en";
    mocks.allowed = true;
    mocks.loaded.mockClear();
    observed.clear();
    disconnect.mockClear();
    vi.stubGlobal("IntersectionObserver", class {
        constructor(private callback: IntersectionObserverCallback) {}
        observe = (target: Element) => observed.set(target, this.callback);
        disconnect = disconnect;
    });
});
afterEach(() => { cleanup(); document.body.replaceChildren(); vi.unstubAllGlobals(); });

function widget(withContainer = true) {
    const host = document.createElement("chat-widget");
    const shadow = host.attachShadow({ mode: "open" });
    if (withContainer) shadow.innerHTML = '<div id="lc_text-widget"><button id="lc_text-widget--btn">Chat</button><button class="lc_text-widget_prompt--prompt-close">Close prompt</button></div>';
    document.body.append(host);
    return host;
}
function section(id: string) {
    const element = document.createElement("section");
    element.id = id;
    document.body.append(element);
    return element;
}
function visible(target: Element, isIntersecting: boolean) {
    act(() => observed.get(target)!([{ target, isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver));
}
const mutations = async () => { await act(async () => { await Promise.resolve(); }); };

describe("optional chat loading and control clearance", () => {
    it.each(["/en/construction/profit-blueprint", "/es/construction/profit-blueprint"])("removes preloaded chat on %s", path => {
        mocks.path = path;
        const host = widget();
        render(<ChatWidget />);
        expect(host.isConnected).toBe(false);
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(mocks.loaded).not.toHaveBeenCalled();
    });
    it("does not load before consent and removes existing widget when consent is withdrawn", () => {
        mocks.allowed = false;
        const view = render(<ChatWidget />);
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        mocks.allowed = true;
        view.rerender(<ChatWidget />);
        const script = screen.getByRole("button", { name: "Load chat script" });
        expect(script).toHaveAttribute("data-nonce", "fixture-nonce");
        expect(script).toHaveAttribute("data-src", "https://widgets.leadconnectorhq.com/loader.js");
        fireEvent.click(script);
        expect(mocks.loaded).toHaveBeenCalledTimes(2);
        const host = widget();
        mocks.allowed = false;
        view.rerender(<ChatWidget />);
        expect(host.isConnected).toBe(false);
    });
    it.each(["/hq", "/en/contact", "/es/contact/"])("omits the launcher on %s", path => {
        mocks.path = path;
        render(<ChatWidget />);
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
    it("positions late-mounted shadow content and collapses its prompt on first scroll and FAQ entry", async () => {
        const faq = section("services-faq");
        const footer = section("site-footer");
        const view = render(<ChatWidget />);
        const host = widget(false);
        await mutations();
        host.shadowRoot!.innerHTML = '<div id="lc_text-widget"><button class="lc_text-widget_prompt--prompt-close">Close</button></div>';
        section("late-render");
        await mutations();
        expect(host.style.position).toBe("fixed");
        expect(host.style.maxWidth).toBe("min(320px, calc(100vw - 32px))");
        const close = vi.fn();
        host.shadowRoot!.querySelector("button")!.addEventListener("click", close);
        fireEvent.scroll(window);
        fireEvent.scroll(window);
        expect(close).toHaveBeenCalledTimes(1);
        visible(faq, false);
        expect(close).toHaveBeenCalledTimes(1);
        visible(faq, true);
        expect(close).toHaveBeenCalledTimes(2);
        visible(footer, true);
        expect(host.style.visibility).toBe("hidden");
        expect(host.style.pointerEvents).toBe("none");
        visible(footer, false);
        expect(host.style.visibility).toBe("visible");
        view.unmount();
        expect(disconnect).toHaveBeenCalledTimes(2);
    });
    it.each([
        ["/en/about", "about-next-step"], ["/es/team", "team-next-step"],
        ["/en/shop", "shop-next-step"], ["/es/shop/guide", "product-add-to-cart"],
        ["/en/services/new", "service-next-step"],
    ])("keeps chat clear of %s action controls", async (path, id) => {
        mocks.path = path;
        const host = widget();
        const footer = section("site-footer");
        const view = render(<ChatWidget />);
        const cta = section(id);
        await mutations();
        // Service pages detect the CTA on initial mount; other routes also support a late mount.
        if (id === "service-next-step") {
            view.unmount();
            render(<ChatWidget />);
        }
        visible(cta, true);
        expect(host.style.visibility).toBe("hidden");
        visible(footer, true);
        visible(cta, false);
        expect(host.style.visibility).toBe("hidden");
        visible(footer, false);
        expect(host.style.visibility).toBe("visible");
        if (path.includes("/shop/")) {
            const bar = section("product-sticky-bar");
            await mutations();
            expect(host.style.visibility).toBe("hidden");
            bar.remove();
            await mutations();
            expect(host.style.visibility).toBe("visible");
        }
    });
    it("keeps booking chat hidden even when its footer leaves view", () => {
        mocks.path = "/es/book";
        const host = widget();
        const footer = section("site-footer");
        render(<ChatWidget />);
        visible(footer, false);
        expect(host.style.visibility).toBe("hidden");
        expect(host.style.pointerEvents).toBe("none");
    });
});
