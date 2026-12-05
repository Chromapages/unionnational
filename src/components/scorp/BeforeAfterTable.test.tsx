import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { BeforeAfterTable } from "./BeforeAfterTable";

afterEach(cleanup);

it("keeps before-and-after amounts associated with the correct comparison headers", () => {
    render(<BeforeAfterTable netProfit={200000} salary={85000} distributions={115000} savings={14000} />);

    const table = within(screen.getByRole("table", { name: "S-Corp tax comparison" }));
    const [, without, withStructure] = table.getAllByRole("columnheader");
    expect(without).toHaveTextContent("Without S-Corp");
    expect(withStructure).toHaveTextContent("With S-Corp Structure");

    for (const [label, expectedBefore, expectedAfter] of [
        ["Illustrative W-2 Salary", "$0", "$85,000"],
        ["Distributions before payroll costs", "$0", "$115,000"],
        ["Illustrative Annual Difference", "$0", "$14,000"],
    ]) {
        const row = within(table.getByRole("row", { name: new RegExp(label) }));
        expect(row.getByRole("rowheader", { name: label })).toBeInTheDocument();
        const [before, after] = row.getAllByRole("cell");
        expect(before.textContent).toBe(expectedBefore);
        expect(after.textContent).toBe(expectedAfter);
    }
});
