import type { AnchorHTMLAttributes } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookkeepingStickyCard } from "./BookkeepingStickyCard";
vi.mock("next/link", () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe("bookkeeping contextual call to action", () => {
    it("updates the message as included services and proof enter the viewport", () => {
        const observations = new Map<Element, IntersectionObserverCallback>();
        const disconnect = vi.fn();
        vi.stubGlobal("IntersectionObserver", class {
            constructor(private callback: IntersectionObserverCallback) {}
            observe = (element: Element) => observations.set(element, this.callback);
            disconnect = disconnect;
        });
        const view = render(<><section id="included" /><section id="bookkeeping-proof" /><BookkeepingStickyCard /></>);
        expect(screen.getByRole("heading", { name: "Start with Strategy" })).toBeInTheDocument();
        const notify = (id: string, isIntersecting: boolean) => {
            const target = document.getElementById(id)!;
            const bounds = target.getBoundingClientRect();
            act(() => observations.get(target)!([{ target, isIntersecting, boundingClientRect: bounds, intersectionRect: bounds,
                intersectionRatio: isIntersecting ? 1 : 0, rootBounds: null, time: performance.now() }], {} as IntersectionObserver));
        };
        notify("included", false);
        expect(screen.getByRole("heading", { name: "Start with Strategy" })).toBeInTheDocument();
        notify("included", true);
        expect(screen.getByRole("heading", { name: "See what clean books unlock" })).toBeInTheDocument();
        notify("bookkeeping-proof", true);
        expect(screen.getByRole("heading", { name: "Built for the work ahead" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Book a Strategy Call" })).toHaveAttribute("href", "/contact");
        view.unmount();
        expect(disconnect).toHaveBeenCalledTimes(2);
    });
    it("retains introductory guidance when there are no observed sections", () => {
        render(<BookkeepingStickyCard />);
        expect(screen.getByRole("heading", { name: "Start with Strategy" })).toBeInTheDocument();
    });
});
