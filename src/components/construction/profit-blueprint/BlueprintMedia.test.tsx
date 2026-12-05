import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlueprintMastery } from "./BlueprintMastery";
import { BlueprintVideoSection } from "./BlueprintVideoSection";
const embla = vi.hoisted(() => ({ available: true, selected: 0, on: vi.fn(), off: vi.fn(), scrollTo: vi.fn() }));
vi.mock("embla-carousel-react", () => ({ default: () => [() => {}, embla.available ? {
    on: embla.on, off: embla.off, scrollTo: embla.scrollTo, selectedScrollSnap: () => embla.selected,
} : undefined] }));
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => children }));
beforeEach(() => { embla.available = true; embla.selected = 0; embla.on.mockReset(); embla.off.mockReset(); embla.scrollTo.mockReset(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("blueprint learning media", () => {
    it("server-renders a first chapter and wires the client slide selector with cleanup", () => {
        const html = renderToString(<BlueprintMastery />);
        expect(html).toContain("Financial Foundation");
        expect(html).not.toContain("Go to slide");
        const view = render(<BlueprintMastery />);
        expect(screen.getAllByRole("heading", { name: "Scalable Growth" })).toHaveLength(2);
        fireEvent.click(screen.getByRole("button", { name: "Go to slide 4" }));
        expect(embla.scrollTo).toHaveBeenCalledWith(3);
        embla.selected = 3;
        act(() => embla.on.mock.calls[0][1]());
        expect(screen.getByRole("button", { name: "Go to slide 4" })).toHaveClass("bg-gold-600");
        view.unmount();
        expect(embla.off).toHaveBeenCalledWith("select", expect.any(Function));
    });
    it("can render before the carousel API is ready", () => {
        embla.available = false;
        render(<BlueprintMastery />);
        fireEvent.click(screen.getByRole("button", { name: "Go to slide 2" }));
        expect(embla.scrollTo).not.toHaveBeenCalled();
    });
    it("plays only when sufficiently visible, supports mute/replay and cleans observation", async () => {
        let observe!: IntersectionObserverCallback;
        const disconnect = vi.fn();
        vi.stubGlobal("IntersectionObserver", class {
            constructor(callback: IntersectionObserverCallback) { observe = callback; }
            observe = vi.fn();
            disconnect = disconnect;
        });
        const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
        const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
        const view = render(<><div id="book-sales">Sales</div><BlueprintVideoSection videoSrc="/fixture.mp4" posterSrc="/poster.jpg" /></>);
        const video = view.container.querySelector("video")!;
        const entry = (isIntersecting: boolean, intersectionRatio: number) => act(() => observe([{ isIntersecting, intersectionRatio } as IntersectionObserverEntry], {} as IntersectionObserver));
        expect(video).toHaveAttribute("preload", "metadata");
        expect(video).toHaveAttribute("poster", "/poster.jpg");
        entry(true, 0.2);
        expect(pause).toHaveBeenCalledOnce();
        entry(true, 0.3);
        expect(play).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole("button", { name: "Unmute video" }));
        expect(video.muted).toBe(false);
        fireEvent.click(screen.getByRole("button", { name: "Mute video" }));
        expect(video.muted).toBe(true);
        video.currentTime = 20;
        fireEvent.ended(video);
        play.mockRejectedValueOnce(new Error("Blocked"));
        fireEvent.click(screen.getByRole("button", { name: "Replay video" }));
        await act(async () => { await Promise.resolve(); });
        expect(video.currentTime).toBe(0);
        expect(screen.queryByRole("button", { name: "Replay video" })).not.toBeInTheDocument();
        play.mockRejectedValueOnce(new Error("Autoplay blocked"));
        entry(true, 0.5);
        await act(async () => { await Promise.resolve(); });
        const sales = screen.getByText("Sales");
        sales.scrollIntoView = vi.fn();
        fireEvent.click(screen.getByRole("link", { name: "Get the Blueprint" }));
        expect(sales.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
        sales.id = "no-book-target";
        fireEvent.click(screen.getByRole("link", { name: "Get the Blueprint" }));
        view.unmount();
        expect(disconnect).toHaveBeenCalledOnce();
    });
});
