import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileCarouselPagination } from "./MobileCarouselPagination";
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe("mobile carousel pagination", () => {
    it("tracks the nearest card and scrolls to the requested card", () => {
        const view = render(<><div id="carousel"><div data-carousel-item /><div data-carousel-item /></div>
            <MobileCarouselPagination carouselId="carousel" slideLabels={["First", "Second"]} /></>);
        const carousel = document.getElementById("carousel")!;
        const scrollBy = vi.fn();
        carousel.scrollBy = scrollBy;
        vi.spyOn(carousel, "getBoundingClientRect").mockReturnValue({ left: 20 } as DOMRect);
        const first = vi.spyOn(carousel.children[0], "getBoundingClientRect").mockReturnValue({ left: 20 } as DOMRect);
        const second = vi.spyOn(carousel.children[1], "getBoundingClientRect").mockReturnValue({ left: 320 } as DOMRect);
        fireEvent.click(screen.getByRole("button", { name: "Second" }));
        expect(scrollBy).toHaveBeenCalledWith({ left: 300 });
        first.mockReturnValue({ left: -280 } as DOMRect);
        second.mockReturnValue({ left: 20 } as DOMRect);
        fireEvent.scroll(carousel);
        expect(screen.getByRole("button", { name: "Second" })).toHaveAttribute("aria-current", "page");
        const remove = vi.spyOn(carousel, "removeEventListener");
        view.unmount();
        expect(remove).toHaveBeenCalledWith("scroll", expect.any(Function));
    });
    it("tolerates an absent or empty carousel", () => {
        const view = render(<MobileCarouselPagination carouselId="missing" slideLabels={["First"]} />);
        fireEvent.click(screen.getByRole("button"));
        view.rerender(<><div id="empty" /><MobileCarouselPagination carouselId="empty" slideLabels={["First"]} /></>);
        fireEvent.scroll(document.getElementById("empty")!);
        fireEvent.click(screen.getByRole("button"));
        expect(screen.getByRole("button")).toHaveAttribute("aria-controls", "empty");
    });
});
