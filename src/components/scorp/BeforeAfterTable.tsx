// src/components/SCorp/BeforeAfterTable.tsx
import { formatCurrency } from "@/lib/scorp-advantage/calculator";
import { calculateEmploymentTaxComparison } from "@/lib/scorp-advantage/employment-tax";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";

interface BeforeAfterTableProps {
    netProfit: number;
    salary: number;
    distributions: number;
    savings: number;
}

export function BeforeAfterTable({ netProfit, salary, distributions, savings }: BeforeAfterTableProps) {
    const { selfEmploymentTax: solePropTax, payrollTax: scorpTax } = calculateEmploymentTaxComparison(netProfit, salary);

    const rows = [
        { label: "Net Profit", without: formatCurrency(netProfit), with: formatCurrency(netProfit) },
        { label: "Illustrative W-2 Salary", without: "$0", with: formatCurrency(salary) },
        { label: "Distributions before payroll costs", without: "$0", with: formatCurrency(distributions) },
        { label: "SE / Combined Payroll Tax", without: formatCurrency(solePropTax), with: formatCurrency(scorpTax) },
        { label: "Illustrative Annual Difference", without: "$0", with: formatCurrency(savings) },
    ];

    return (
        <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.10)]">
            <Table className="table-fixed">
                <TableCaption className="sr-only">S-Corp tax comparison</TableCaption>
                <TableHeader>
                    <TableRow className="border-0 bg-brand-950 text-white">
                        <TableHead scope="col" className="w-2/5 px-2 text-slate-300 sm:px-4">Comparison</TableHead>
                        <TableHead scope="col" className="w-[30%] px-2 text-right text-slate-300 sm:px-4">Without S-Corp</TableHead>
                        <TableHead scope="col" className="w-[30%] px-2 text-right text-gold-400 sm:px-4">With S-Corp Structure</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {rows.map((row) => (
                        <TableRow key={row.label} className="border-b-0 border-t border-slate-100">
                            <TableHead scope="row" className="px-2 text-brand-950 sm:px-4">{row.label}</TableHead>
                            <TableCell className="px-2 text-right tabular-nums text-slate-600 sm:px-4">{row.without}</TableCell>
                            <TableCell className="bg-gold-500/[0.06] px-2 text-right font-semibold tabular-nums text-brand-950 sm:px-4">{row.with}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}
