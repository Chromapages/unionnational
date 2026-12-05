import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TableOfContents } from "./TableOfContents";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe("article contents navigation", () => {
    it("observes existing anchors, highlights the visible heading and disconnects", () => {
        let callback!: IntersectionObserverCallback;
        const observe = vi.fn();
        const disconnect = vi.fn();
        vi.stubGlobal("IntersectionObserver", class {
            constructor(fn: IntersectionObserverCallback) { callback = fn; }
            observe = observe;
            disconnect = disconnect;
        });
        const view = render(<><h2 id="first">First body</h2><h3 id="second">Second body</h3><TableOfContents locale="en" headings={[
            { id: "first", text: "First", level: 2 }, { id: "second", text: "Second", level: 3 }, { id: "missing", text: "Missing", level: 2 },
        ]} /></>);
        expect(observe).toHaveBeenCalledTimes(2);
        expect(screen.getByRole("link", { name: "First" })).toHaveClass("text-gold-600");
        const target = document.getElementById("second")!;
        act(() => callback([{ target, isIntersecting: false } as unknown as IntersectionObserverEntry], {} as IntersectionObserver));
        expect(screen.getByRole("link", { name: "First" })).toHaveClass("text-gold-600");
        act(() => callback([{ target, isIntersecting: true } as unknown as IntersectionObserverEntry], {} as IntersectionObserver));
        expect(screen.getByRole("link", { name: "Second" })).toHaveClass("text-gold-600", "pl-4");
        expect(screen.getByRole("link", { name: "Second" })).toHaveAttribute("href", "#second");
        view.unmount();
        expect(disconnect).toHaveBeenCalledOnce();
    });
    it("handles missing body elements and empty articles", () => {
        const view = render(<TableOfContents headings={[{ id: "missing", text: "Missing", level: 2 }]} locale="en" />);
        expect(screen.getByRole("link")).toHaveAttribute("href", "#missing");
        view.rerender(<TableOfContents headings={[]} locale="en" />);
        expect(view.container).toBeEmptyDOMElement();
    });
});
