import type { ImgHTMLAttributes, ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShopHero } from "./ShopHero";
import { TestimonialWall } from "./TestimonialWall";
import { AuthorBio } from "./AuthorBio";
import { FeatureBento } from "./FeatureBento";
const carousel = vi.hoisted(() => ({
    available: true, selected: 0, on: vi.fn(), scrollPrev: vi.fn(), scrollNext: vi.fn(), scrollTo: vi.fn(),
    selectedScrollSnap: (): number => carousel.selected,
}));
vi.mock("embla-carousel-react", () => ({ default: () => [() => {}, carousel.available ? carousel : undefined] }));
vi.mock("embla-carousel-autoplay", () => ({ default: () => ({}) }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string, values?: { number?: number }) => values?.number ? `${key} ${values.number}` : key }));
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => children }));
vi.mock("next/image", () => ({ default: ({ src, alt }: ImgHTMLAttributes<HTMLImageElement>) =>
    // eslint-disable-next-line @next/next/no-img-element -- Test the rendered asset without Next loading.
    <img src={src} alt={alt} /> }));
beforeEach(() => { carousel.available = true; carousel.selected = 0; vi.clearAllMocks(); });
afterEach(cleanup);
describe("shop editorial presentation", () => {
    it("navigates curated hero slides and reflects carousel selection", () => {
        const view = render(<ShopHero title="Resource library" subtitle="Practical guides" slides={[{ imageUrl: "/a.jpg" }, { imageUrl: "/b.jpg" }]} />);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Resource library");
        expect(view.container.querySelectorAll('[style*="background-image"]')).toHaveLength(2);
        expect(screen.getByRole("link", { name: "browseResources" })).toHaveAttribute("href", "#browse");
        fireEvent.click(screen.getByRole("button", { name: "previousSlide" }));
        fireEvent.click(screen.getByRole("button", { name: "nextSlide" }));
        fireEvent.click(screen.getByRole("button", { name: "goToSlide 2" }));
        expect(carousel.scrollPrev).toHaveBeenCalledOnce();
        expect(carousel.scrollNext).toHaveBeenCalledOnce();
        expect(carousel.scrollTo).toHaveBeenCalledWith(1);
        carousel.selected = 1;
        act(() => carousel.on.mock.calls.find(call => call[0] === "select")![1](carousel));
        expect(screen.getByRole("button", { name: "goToSlide 2" })).toHaveClass("bg-gold-500");
    });
    it("uses fallback slides before the carousel is ready", () => {
        carousel.available = false;
        render(<ShopHero title="Library" subtitle="Guides" />);
        expect(screen.getAllByRole("button", { name: /goToSlide/ })).toHaveLength(3);
        for (const name of ["previousSlide", "nextSlide", "goToSlide 3"]) fireEvent.click(screen.getByRole("button", { name }));
        expect(carousel.scrollTo).not.toHaveBeenCalled();
        expect(carousel.scrollPrev).not.toHaveBeenCalled();
        expect(carousel.scrollNext).not.toHaveBeenCalled();
    });
    it("filters incomplete reader feedback and renders the same approved quote on server and client", () => {
        const complete = { _id: "reader", clientName: "Taylor", clientTitle: "Owner", clientCompany: "Fixture", quote: "Helpful guidance", rating: 4 };
        const testimonials = [{ ...complete, _id: "missing-quote", quote: "" }, { ...complete, _id: "missing-name", clientName: "" }, complete];
        const html = renderToString(<TestimonialWall testimonials={testimonials} />);
        expect(html).toContain("Helpful guidance");
        expect(html).toContain("testimonial-cinematic-bg.png");
        const view = render(<TestimonialWall testimonials={testimonials} backgroundImage={{ url: "/custom.jpg", alt: "Reader background" }} />);
        expect(screen.getByRole("img", { name: "Reader background" })).toHaveAttribute("src", "/custom.jpg");
        expect(screen.getByText(/Helpful guidance/)).toBeInTheDocument();
        expect(view.container.querySelectorAll(".lucide-star")).toHaveLength(4);
        view.rerender(<TestimonialWall testimonials={[{ ...complete, clientCompany: "" }]} />);
        expect(screen.queryByText(/•/)).not.toBeInTheDocument();
        view.rerender(<TestimonialWall />);
        expect(view.container).toBeEmptyDOMElement();
    });
    it("uses authored biography paragraphs, falling back only to supplied credentials", () => {
        const author = { name: "Alex", role: "Advisor", imageUrl: "/author.jpg", credentials: ["Credential one", "Credential two"] };
        const view = render(<AuthorBio />);
        expect(view.container).toBeEmptyDOMElement();
        view.rerender(<AuthorBio author={{ ...author, bioShort: "First paragraph\n\nSecond paragraph" }} />);
        expect(screen.getByText("First paragraph")).toBeInTheDocument();
        expect(screen.getByText("Second paragraph")).toBeInTheDocument();
        expect(screen.queryByText("Credential one")).not.toBeInTheDocument();
        expect(screen.getByRole("img", { name: "Alex" })).toHaveAttribute("src", "/author.jpg");
        view.rerender(<AuthorBio author={{ ...author, imageUrl: "" }} />);
        expect(screen.getByText("Credential one")).toBeInTheDocument();
        expect(screen.getByText("Profile Image")).toBeInTheDocument();
        view.rerender(<AuthorBio author={{ ...author, credentials: [] }} />);
        expect(screen.queryByText("Credential one")).not.toBeInTheDocument();
    });
    it.each([
        ["EBOOK", "ebook", "PDF Playbook", "format.pdf", "Compliance Clarity"],
        ["template", "template", "Templates", "format.template", "Execution Ready"],
        ["course", "course", "Video Masterclass", "format.video", "Skill Lift"],
        ["bundle", "other", "Bundle", "defaultDescription", "Strategic Savings"],
        ["Print", undefined, "Print", "defaultDescription", "Strategic Savings"],
        [undefined, undefined, "Resource", "defaultDescription", "Strategic Savings"],
    ])("describes the selected product format %s", (format, category, label, description, impact) => {
        render(<FeatureBento format={format} category={category} />);
        for (const text of [label, description, impact, "delivery.description", "execution.description"]) expect(screen.getByText(text)).toBeInTheDocument();
    });
});
