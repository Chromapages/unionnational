import type { AnchorHTMLAttributes, ImgHTMLAttributes, ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StatsSection } from "./StatsSection";
import { TestimonialsCarousel } from "./TestimonialsCarousel";
import { TestimonialCard } from "./TestimonialCard";
import { FloatingTaxButton } from "./FloatingTaxButton";
import { SCorpCalculator } from "./SCorpCalculator";
const carousel = vi.hoisted(() => ({
    available: true, selected: 0, on: vi.fn(), scrollPrev: vi.fn(), scrollNext: vi.fn(), scrollTo: vi.fn(),
    selectedScrollSnap: (): number => carousel.selected, scrollSnapList: () => [0, 1],
}));
vi.mock("embla-carousel-react", () => ({ default: () => [() => {}, carousel.available ? carousel : undefined] }));
vi.mock("embla-carousel-autoplay", () => ({ default: () => ({}) }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => children }));
vi.mock("next/image", () => ({ default: ({ src, alt }: ImgHTMLAttributes<HTMLImageElement>) =>
    // eslint-disable-next-line @next/next/no-img-element -- Native image for rendering assertions.
    <img src={src} alt={alt} /> }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) =>
    <a {...props} onClick={event => { event.preventDefault(); onClick?.(event); }} /> }));
beforeEach(() => { carousel.available = true; carousel.selected = 0; vi.clearAllMocks(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("homepage interactions", () => {
    it("counts statistics only after visibility and stops observation and animation on unmount", () => {
        const callbacks: IntersectionObserverCallback[] = [];
        const disconnect = vi.fn();
        vi.stubGlobal("IntersectionObserver", class {
            constructor(callback: IntersectionObserverCallback) { callbacks.push(callback); }
            observe = vi.fn();
            disconnect = disconnect;
        });
        const frames: FrameRequestCallback[] = [];
        vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frames.push(callback); return frames.length; });
        const cancel = vi.fn();
        vi.stubGlobal("cancelAnimationFrame", cancel);
        const view = render(<StatsSection />);
        expect(screen.getAllByText("0+")).toHaveLength(4);
        const notify = (visible: boolean) => act(() => callbacks.forEach(callback => callback([{ isIntersecting: visible } as IntersectionObserverEntry], {} as IntersectionObserver)));
        notify(false);
        expect(frames).toHaveLength(0);
        notify(true);
        expect(disconnect).toHaveBeenCalledTimes(4);
        act(() => frames.splice(0).forEach(frame => frame(100)));
        act(() => frames.splice(0).forEach(frame => frame(1100)));
        expect(screen.queryByText("500+")).not.toBeInTheDocument();
        act(() => frames.splice(0).forEach(frame => frame(2100)));
        for (const value of ["500+", "3,528+", "48+", "6+"]) expect(screen.getByText(value)).toBeInTheDocument();
        view.unmount();
        expect(cancel).toHaveBeenCalledTimes(4);
        expect(disconnect).toHaveBeenCalledTimes(8);
    });
    it("navigates testimonials and follows selected slide events", () => {
        render(<TestimonialsCarousel testimonials={[{ _id: "one", quote: "Useful guidance", clientName: "Alex", rating: 4 }]} />);
        expect(screen.getByText(/Useful guidance/)).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole("button", { name: "Previous slide" })[0]);
        fireEvent.click(screen.getAllByRole("button", { name: "Next slide" })[0]);
        fireEvent.click(screen.getByRole("button", { name: "Go to slide 2" }));
        expect(carousel.scrollPrev).toHaveBeenCalledOnce();
        expect(carousel.scrollNext).toHaveBeenCalledOnce();
        expect(carousel.scrollTo).toHaveBeenCalledWith(1);
        carousel.selected = 1;
        act(() => carousel.on.mock.calls.find(call => call[0] === "select")![1]());
        expect(screen.getByRole("button", { name: "Go to slide 2" })).toHaveClass("bg-gold-500");
    });
    it("tolerates an uninitialized testimonial carousel", () => {
        carousel.available = false;
        render(<TestimonialsCarousel testimonials={[]} />);
        fireEvent.click(screen.getAllByRole("button", { name: "Previous slide" })[0]);
        fireEvent.click(screen.getAllByRole("button", { name: "Next slide" })[0]);
        expect(carousel.scrollPrev).not.toHaveBeenCalled();
        expect(carousel.scrollNext).not.toHaveBeenCalled();
    });
    it.each([true, false])("expands a long testimonial, preserving its full text and author (portrait: %s)", async portrait => {
        const quote = portrait ? "A useful recommendation. ".repeat(12) : "x".repeat(250);
        const testimonial = { _id: "quote", quote, clientName: "Taylor", clientTitle: portrait ? "Owner" : undefined,
            clientCompany: portrait ? "Fixture LLC" : undefined, rating: 3, image: portrait ? { asset: { url: "/person.jpg" } } : undefined };
        render(<TestimonialCard testimonial={testimonial} index={0} />);
        const opener = screen.getByRole("button", { name: "Read More" });
        fireEvent.click(opener);
        const dialog = await screen.findByRole("dialog", { name: "Taylor" });
        expect(dialog).toHaveTextContent(quote.trim());
        expect(within(dialog).getByLabelText("3 out of 5 stars")).toBeInTheDocument();
        if (portrait) expect(within(dialog).getByRole("img", { name: "Taylor" })).toHaveAttribute("src", "/person.jpg");
        fireEvent.click(within(dialog).getByRole("button", { name: "Close testimonial" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });
    it("opens the floating assessment drawer and supports keyboard and destination dismissal", async () => {
        render(<FloatingTaxButton />);
        const open = screen.getByRole("button", { name: "buttonAria" });
        fireEvent.click(open);
        expect(screen.getByRole("dialog", { name: "title" })).toBeInTheDocument();
        fireEvent.keyDown(window, { key: "Enter" });
        expect(open).toHaveAttribute("aria-expanded", "true");
        fireEvent.keyDown(window, { key: "Escape" });
        expect(open).toHaveAttribute("aria-expanded", "false");
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        fireEvent.click(open);
        expect(screen.getByRole("link", { name: "cta" })).toHaveAttribute("href", "/health-check");
        fireEvent.click(screen.getByRole("link", { name: "cta" }));
        expect(open).toHaveAttribute("aria-expanded", "false");
    });
    it("rejects empty and nonpositive calculator input, and floors small-income savings at zero", () => {
        render(<SCorpCalculator />);
        const calculate = screen.getByRole("button", { name: "Calculate Savings" });
        fireEvent.click(calculate);
        expect(screen.queryByText("Potential Savings:")).not.toBeInTheDocument();
        fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "-1" } });
        fireEvent.click(calculate);
        expect(screen.queryByText("Potential Savings:")).not.toBeInTheDocument();
        fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "40000" } });
        fireEvent.click(calculate);
        expect(screen.getByText("$0")).toBeInTheDocument();
        fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "150000" } });
        fireEvent.click(calculate);
        expect(screen.getByText("$12,014")).toBeInTheDocument();
        fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "400000" } });
        fireEvent.click(calculate);
        expect(screen.getByText("$13,259")).toBeInTheDocument();
    });
});
