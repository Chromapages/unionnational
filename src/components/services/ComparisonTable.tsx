"use client";

import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";

interface ComparisonPoint {
    feature: string;
    diy: boolean;
    bigFirm: boolean;
    unionNational: boolean;
}

interface ComparisonTableProps {
    points: ComparisonPoint[];
}

export function ComparisonTable({ points }: ComparisonTableProps) {
    if (!points || points.length === 0) return null;

    return (
        <Table className="min-w-[600px]" containerProps={{ tabIndex: 0, role: "region", "aria-label": "Service comparison, scrollable" }}>
            <TableCaption className="sr-only">Service comparison</TableCaption>
            <TableHeader>
                <TableRow className="border-zinc-200">
                    <TableHead scope="col" className="w-1/3 text-zinc-600">Feature</TableHead>
                    <TableHead scope="col" className="w-1/6 text-center font-bold text-zinc-600">DIY / Software</TableHead>
                    <TableHead scope="col" className="w-1/6 text-center font-bold text-zinc-600">Big Firm</TableHead>
                    <TableHead scope="col" className="w-1/4 rounded-t-xl border-b-2 border-brand-900 bg-brand-50 text-center font-bold text-brand-900">
                        Union National
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {points.map((point, i) => (
                    <TableRow key={i} className="border-zinc-100 transition-colors hover:bg-zinc-50/50">
                        <TableHead scope="row" className="font-medium text-zinc-700">
                            {point.feature}
                        </TableHead>
                        <TableCell className="text-center">
                            <span className="sr-only">{point.diy ? "Yes" : "No"}</span>
                            {point.diy ? <Check aria-hidden="true" className="mx-auto size-5 text-emerald-700" /> : <X aria-hidden="true" className="mx-auto size-5 text-zinc-500" />}
                        </TableCell>
                        <TableCell className="text-center">
                            <span className="sr-only">{point.bigFirm ? "Yes" : "No"}</span>
                            {point.bigFirm ? <Check aria-hidden="true" className="mx-auto size-5 text-emerald-700" /> : <X aria-hidden="true" className="mx-auto size-5 text-zinc-500" />}
                        </TableCell>
                        <TableCell className={cn("bg-brand-50/50 text-center", i === points.length - 1 && "rounded-b-xl")}>
                            <span className="sr-only">{point.unionNational ? "Yes" : "No"}</span>
                            {point.unionNational ? (
                                <div className="mx-auto flex size-6 items-center justify-center rounded-full bg-emerald-700 shadow-sm">
                                    <Check aria-hidden="true" className="size-4 text-white" />
                                </div>
                            ) : (
                                <X aria-hidden="true" className="mx-auto size-5 text-red-600" />
                            )}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
