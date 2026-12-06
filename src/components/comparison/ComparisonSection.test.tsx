import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ComparisonGrid, ComparisonSection } from "./ComparisonSection";
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => children }));
afterEach(cleanup);
const comparison = {
    _id: "plans", title: "Service comparison", subtitle: "Compare support", comparisonType: "services",
    showUnionNational: true, unionNationalLabel: "Our team", competitors: ["Basic", "Premium"], badge: "Recommended",
    cta: { text: "Discuss a plan", url: "/book" },
    features: [
        { featureName: "Support", unionValue: "Dedicated", unionHighlight: true, competitorValues: ["Email", "Phone"] },
        { featureName: "Review", unionValue: "yes", isCheckmark: true, competitorValues: ["no", "yes"] },
        { featureName: "Audit", unionValue: "no", isCheckmark: true, competitorValues: ["true", "false"] },
        { featureName: "Schedule", unionValue: "Quarterly" },
    ],
};
describe("comparison views", () => {
    it("keeps each mobile competitor's values aligned with its desktop column", () => {
        render(<ComparisonSection comparison={comparison} />);
        const table = screen.getByRole("table", { name: "Service comparison" });
        expect(within(table).getByRole("row", { name: "Support Dedicated Email Phone" })).toBeInTheDocument();
        const card = (title: string) => screen.getByRole("heading", { name: title }).parentElement!.parentElement!;
        expect(within(card("Basic")).getByText("Email")).toBeInTheDocument();
        expect(within(card("Basic")).queryByText("Phone")).not.toBeInTheDocument();
        expect(within(card("Premium")).getByText("Phone")).toBeInTheDocument();
        expect(within(card("Premium")).queryByText("Email")).not.toBeInTheDocument();
        expect(within(card("Our team")).getByText("Yes")).toBeInTheDocument();
        expect(within(card("Our team")).getByText("No")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Discuss a plan" })).toHaveAttribute("href", "/book");
    });
    it("bounds arrow navigation and allows direct selection", () => {
        const view = render(<ComparisonSection comparison={comparison} />);
        const [first, , third, previous, next] = screen.getAllByRole("button");
        expect(previous).toBeDisabled();
        fireEvent.click(next);
        expect(screen.getByText("2 of 3")).toBeInTheDocument();
        fireEvent.click(third);
        expect(next).toBeDisabled();
        expect(view.container.querySelector('[style*="translateX"]')).toHaveStyle({ transform: "translateX(-200%)" });
        fireEvent.click(previous);
        expect(screen.getByText("2 of 3")).toBeInTheDocument();
        fireEvent.click(first);
        expect(previous).toBeDisabled();
    });
    it("supports competitor-only grids, optional content, and empty collections", () => {
        const view = render(<ComparisonGrid comparisons={[]} />);
        expect(view.container).toBeEmptyDOMElement();
        view.rerender(<ComparisonGrid comparisons={[{ ...comparison, showUnionNational: false, badge: undefined, subtitle: undefined, cta: undefined }]} />);
        expect(screen.queryByRole("heading", { name: "Our team" })).not.toBeInTheDocument();
        expect(screen.queryByRole("link")).not.toBeInTheDocument();
        expect(screen.getByText("1 of 2")).toBeInTheDocument();
        expect(within(screen.getByRole("table")).getAllByRole("columnheader")).toHaveLength(3);
    });
});
