"use client";

import { useId } from "react";
import { RevealOnScroll } from "@/components/ui/RevealOnScroll";
import { Check, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";

interface ComparisonRow {
    feature: string;
    generic: string;
    architect: string;
    architectHighlight?: boolean;
}

interface ComparisonTableProps {
    title: string;
    subtitle: string;
    rows: ComparisonRow[];
}

export function ComparisonTable({
    title,
    subtitle,
    rows
}: ComparisonTableProps) {
    const headingId = useId();
    return (
        <section className="py-24 px-6 lg:px-8 bg-white relative overflow-hidden">
            {/* Background Decorations */}
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-gold-500/5 rounded-full blur-[100px] pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-brand-500/5 rounded-full blur-[100px] pointer-events-none"></div>

            <div className="max-w-7xl mx-auto relative z-10">
                <RevealOnScroll className="text-center mb-20">
                    <h2 id={headingId} className="text-4xl md:text-6xl font-bold font-heading text-brand-950 tracking-tighter leading-tight mb-6">
                        {title}
                    </h2>
                    <p className="text-xl text-slate-500 font-light max-w-2xl mx-auto">
                        {subtitle}
                    </p>
                </RevealOnScroll>

                <div className="max-w-5xl mx-auto">
                    <RevealOnScroll>
                        <div className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden">
                            <Table
                                aria-labelledby={headingId}
                                className="min-w-[30rem] table-fixed"
                                containerProps={{ tabIndex: 0, role: "region", "aria-labelledby": headingId }}
                            >
                                <TableHeader>
                                    <TableRow className="border-0 bg-brand-950 text-white">
                                        <TableHead scope="col" className="w-1/3 border-r border-white/5 font-bold uppercase tracking-widest text-slate-300 md:p-8 lg:p-10">
                                            Capability
                                        </TableHead>
                                        <TableHead scope="col" className="w-1/3 border-r border-white/5 text-center font-bold uppercase tracking-widest text-slate-300 md:p-8 lg:p-10">
                                            Standard CPA
                                        </TableHead>
                                        <TableHead scope="col" className="w-1/3 text-center font-black uppercase tracking-widest text-gold-400 md:p-8 lg:p-10">
                                            <span className="inline-flex items-center gap-2"><ShieldCheck size={18} className="shrink-0" aria-hidden="true" /> Wealth Architect</span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {rows.map((row, i) => (
                                        <TableRow key={i} className="border-slate-100 transition-colors hover:bg-slate-50/50">
                                            <TableHead scope="row" className="border-r border-slate-100 font-heading text-base font-bold italic text-brand-950 md:p-8 lg:px-10 lg:text-xl">
                                                {row.feature}
                                            </TableHead>
                                            <TableCell className="border-r border-slate-100 text-center text-slate-600 md:p-8 lg:px-10">
                                                {row.generic}
                                            </TableCell>
                                            <TableCell className={cn(
                                                "bg-gold-500/[0.03] text-center font-bold text-brand-900 md:p-8 lg:px-10",
                                                row.architectHighlight && "text-gold-700",
                                            )}>
                                                <div className="flex items-center justify-center gap-3">
                                                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-gold-500 text-brand-950">
                                                        <Check size={14} strokeWidth={4} aria-hidden="true" />
                                                    </span>
                                                    <span>{row.architect}</span>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>

                            <div className="bg-slate-50 p-8 text-center">
                                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">
                                    Strategic Analysis Verified • 2026 Standards
                                </div>
                            </div>
                        </div>
                    </RevealOnScroll>
                </div>
            </div>
        </section>
    );
}
