import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { JobCostCalculator } from "./JobCostCalculator";
import { useJobCostCalculator } from "./useJobCostCalculator";
afterEach(cleanup);
describe("educational job cost calculator", () => {
    it("reconciles revenue, costs, taxes and take-home", () => {
        const { result } = renderHook(useJobCostCalculator);
        expect(result.current.results).toMatchObject({ grossProfit: 6000, overheadAmount: 1500, netProfitBeforeTax: 4500 });
        expect(result.current.results.seTaxAmount).toBeCloseTo(688.5);
        expect(result.current.results.incomeTaxAmount).toBeCloseTo(952.875);
        expect(result.current.results.trueTakeHome).toBeCloseTo(2858.625);
        act(() => result.current.updateField("taxRate", 0));
        expect(result.current.results.incomeTaxAmount).toBe(0);
        expect(result.current.results.trueTakeHome).toBeCloseTo(3811.5);
        act(() => result.current.updateField("revenue", 0));
        expect(result.current.results).toMatchObject({ totalTax: 0, trueTakeHome: 0, profitMargin: 0 });
    });
    it("updates the entire display from cost inputs, including loss and high-tax cases", () => {
        render(<JobCostCalculator />);
        expect(screen.getByRole("heading", { name: "$2,859" })).toBeInTheDocument();
        expect(screen.getByText("28.6% Real Margin")).toBeInTheDocument();
        const [revenue, materials, labor] = screen.getAllByRole("spinbutton");
        fireEvent.change(materials, { target: { value: "3000" } });
        fireEvent.change(labor, { target: { value: "2000" } });
        fireEvent.change(screen.getAllByRole("slider")[0], { target: { value: "0" } });
        fireEvent.change(screen.getAllByRole("slider")[1], { target: { value: "50" } });
        expect(screen.getByText("High Tax Impact")).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "$2,118" })).toBeInTheDocument();
        fireEvent.change(revenue, { target: { value: "0" } });
        expect(screen.getByRole("heading", { name: "$0" })).toBeInTheDocument();
        expect(screen.getByText("0.0% Real Margin")).toBeInTheDocument();
        expect(screen.queryByText("High Tax Impact")).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Get Your Profit Plan" })).toHaveAttribute("href", "/contact?topic=calculator");
    });
});
