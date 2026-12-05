import type { HTMLAttributes, ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OptionalServices } from "./OptionalServices";
import type { PricingTier } from "@/types/sanity";
vi.mock("@/components/ui/SwipeableCarousel", () => ({ SwipeableCarousel: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("framer-motion", () => ({
    motion: { div: ({ children, onClick, className }: HTMLAttributes<HTMLDivElement>) => <div onClick={onClick} className={className}>{children}</div> },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));
afterEach(() => { cleanup(); document.body.style.overflow = ""; });
const tier: PricingTier = {
    _id: "fixture", name: "Prior Year Review", slug: { current: "prior-year" }, category: "optional",
    tagline: "Catch up on filings", price: "$300", billingPeriod: "return",
    features: ["Review", "Reconcile", "File", "Delivery"],
    relatedService: { _id: "related", title: "Review", slug: { current: "tax-review" }, shortDescription: "Review your records", icon: "Notebook" },
};
describe("optional service selection", () => {
    it("omits the section without optional services", () => {
        const { container } = render(<OptionalServices tiers={[{ ...tier, category: "advisory" }]} />);
        expect(container).toBeEmptyDOMElement();
    });
    it("expands the full offer, locks scrolling and links the related consultation", () => {
        const view = render(<OptionalServices tiers={[tier]} />);
        expect(screen.getByText("+1 more features")).toBeVisible();
        expect(screen.queryByText("Delivery")).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Prior Year Review/ }));
        expect(screen.getByRole("heading", { level: 2, name: "Prior Year Review" })).toBeVisible();
        expect(screen.getByText("Delivery")).toBeVisible();
        expect(screen.getByText("Review your records")).toBeVisible();
        expect(document.body.style.overflow).toBe("hidden");
        expect(screen.getByRole("link", { name: "Schedule Consultation" })).toHaveAttribute("href", "/contact?service=tax-review");
        fireEvent.click(screen.getByText("Delivery"));
        expect(screen.getByRole("button", { name: "Close modal" })).toBeVisible();
        fireEvent.keyDown(window, { key: "Tab" });
        expect(document.body.style.overflow).toBe("hidden");
        fireEvent.keyDown(window, { key: "Escape" });
        expect(screen.queryByRole("button", { name: "Close modal" })).not.toBeInTheDocument();
        expect(document.body.style.overflow).not.toBe("hidden");
        fireEvent.click(screen.getByRole("button", { name: /Prior Year Review/ }));
        view.unmount();
        expect(document.body.style.overflow).not.toBe("hidden");
    });
    it.each(["prior", "irs", "notice", "state", "amend", "other"])("supports a sparse %s offer and all dismissal controls", slug => {
        const view = render(<OptionalServices tiers={[{ ...tier, slug: { current: slug }, relatedService: undefined, tagline: undefined, billingPeriod: undefined, features: [] }]} />);
        const open = () => fireEvent.click(screen.getByRole("button", { name: /Prior Year Review/ }));
        open();
        expect(screen.getByRole("link", { name: "Schedule Consultation" })).toHaveAttribute("href", `/contact?service=${slug}`);
        expect(screen.queryByText("What's Included")).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Close modal" }));
        open();
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        open();
        fireEvent.click(view.container.querySelector(".backdrop-blur-sm")!);
        expect(screen.queryByRole("button", { name: "Close modal" })).not.toBeInTheDocument();
    });
});
