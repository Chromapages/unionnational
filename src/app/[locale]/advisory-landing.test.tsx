import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TaxPlanningClient from "./tax-planning/TaxPlanningClient";
import FractionalCFOClient from "./fractional-cfo/FractionalCFOClient";
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => children }));
afterEach(cleanup);
describe("advisory landing page journeys", () => {
    it.each([
        [TaxPlanningClient, "Strategy vs. Reaction.", "How is Tax Planning different from Tax Preparation?", "Is this for every business owner?"],
        [FractionalCFOClient, "Advisory vs. Compliance.", "When does a business typically need a Fractional CFO?", "How is this different from my current bookkeeper or CPA?"],
    ] as const)("offers accessible comparisons, intake routes and one expanded FAQ", (Page, tableName, firstQuestion, secondQuestion) => {
        render(<Page />);
        const table = screen.getByRole("table", { name: tableName });
        expect(table.querySelectorAll("tbody tr").length).toBeGreaterThan(2);
        expect(screen.getByRole("region", { name: tableName })).toHaveAttribute("tabindex", "0");
        const links = screen.getAllByRole("link").map(link => link.getAttribute("href"));
        expect(links).toContain("/intake");
        expect(links).toContain("/book");
        const first = screen.getByRole("button", { name: firstQuestion });
        const second = screen.getByRole("button", { name: secondQuestion });
        const firstPanel = first.nextElementSibling!;
        const secondPanel = second.nextElementSibling!;
        expect(firstPanel).toHaveClass("max-h-0");
        fireEvent.click(first);
        expect(firstPanel).toHaveClass("max-h-96");
        fireEvent.click(second);
        expect(firstPanel).toHaveClass("max-h-0");
        expect(secondPanel).toHaveClass("max-h-96");
        fireEvent.click(second);
        expect(secondPanel).toHaveClass("max-h-0");
    });
});
