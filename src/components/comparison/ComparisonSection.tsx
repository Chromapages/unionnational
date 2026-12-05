"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Check, X, Star, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { RevealOnScroll } from "@/components/ui/RevealOnScroll";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";

interface Feature {
    featureName: string;
    unionValue: string;
    unionHighlight?: boolean;
    competitorValues?: string[];
    isCheckmark?: boolean;
    icon?: string;
}

interface ComparisonTable {
    _id: string;
    title: string;
    subtitle?: string;
    comparisonType: string;
    industry?: string;
    showUnionNational: boolean;
    unionNationalLabel: string;
    competitors: string[];
    features: Feature[];
    cta?: {
        text: string;
        url: string;
    };
    badge?: string;
}

interface ComparisonSectionProps {
    comparison: ComparisonTable;
    className?: string;
}

function ComparisonMark({ checked, highlighted }: { checked: boolean; highlighted?: boolean }) {
    return (
        <>
            <span className="sr-only">{checked ? "Yes" : "No"}</span>
            {checked
                ? <Check aria-hidden="true" className={cn("size-5", highlighted ? "text-gold-400" : "text-white/60")} />
                : <X aria-hidden="true" className="size-5 text-white/60" />}
        </>
    );
}

function UnionValue({ value, highlight, isCheckmark }: { value: string; highlight?: boolean; isCheckmark?: boolean }) {
    if (isCheckmark) {
        return <ComparisonMark checked={/true|yes|check/i.test(value)} highlighted />;
    }

    return (
        <span className={cn(
            "font-medium",
            highlight ? "text-gold-200" : "text-white"
        )}>
            {value}
        </span>
    );
}

function CompetitorValue({ value, isCheckmark }: { value: string; isCheckmark?: boolean }) {
    if (isCheckmark) {
        return <ComparisonMark checked={/true|yes|check/i.test(value)} />;
    }

    return <span className="text-white/60">{value}</span>;
}

export function ComparisonSection({ comparison, className }: ComparisonSectionProps) {
    const [activeCard, setActiveCard] = useState(0);
    const headingId = useId();
    const { title, subtitle, competitors, features, cta, badge, unionNationalLabel, showUnionNational } = comparison;

    const totalColumns = showUnionNational ? competitors.length + 1 : competitors.length;

    return (
        <section className={cn("py-20 bg-brand-950", className)}>
            <div className="max-w-7xl mx-auto px-6">
                <RevealOnScroll>
                    <div className="text-center mb-12">
                        {badge && (
                            <Badge variant="inverse" className="mb-4 px-3 py-1 font-bold uppercase tracking-wider text-gold-300">
                                <Star aria-hidden="true" />
                                {badge}
                            </Badge>
                        )}
                        <h2 id={headingId} className="text-3xl md:text-4xl font-bold text-white font-heading mb-4 tracking-tighter leading-[1.1]">
                            {title}
                        </h2>
                        {subtitle && (
                            <p className="max-w-2xl mx-auto text-lg text-white/70">
                                {subtitle}
                            </p>
                        )}
                    </div>
                </RevealOnScroll>

                {/* Mobile View - Swipeable Cards */}
                <div className="lg:hidden">
                    <div className="relative overflow-hidden">
                        <div 
                            className="flex transition-transform duration-300 ease-out"
                            style={{ transform: `translateX(-${activeCard * 100}%)` }}
                        >
                            {/* Union National Card */}
                            {showUnionNational && (
                                <div className="w-full flex-shrink-0 px-4">
                                    <ComparisonCard
                                        title={unionNationalLabel}
                                        features={features}
                                        isUnion={true}
                                        isHighlighted={true}
                                    />
                                </div>
                            )}
                            {/* Competitor Cards */}
                            {competitors.map((competitor, index) => (
                                <div key={index} className="w-full flex-shrink-0 px-4">
                                    <ComparisonCard
                                        title={competitor}
                                        features={features}
                                        isUnion={false}
                                        competitorIndex={index}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Navigation Dots */}
                    <div className="flex justify-center gap-2 mt-6">
                        {Array.from({ length: totalColumns }).map((_, index) => (
                            <Button unstyled type="submit"
                                key={index}
                                onClick={() => setActiveCard(index)}
                                className={cn(
                                    "h-2 rounded-full transition-all",
                                    activeCard === index ? "w-8 bg-gold-500" : "w-2 bg-white/20"
                                )}
                            />
                        ))}
                    </div>

                    {/* Arrow Navigation */}
                    <div className="flex justify-between items-center mt-4 px-4">
                        <Button unstyled type="submit"
                            onClick={() => setActiveCard(Math.max(0, activeCard - 1))}
                            disabled={activeCard === 0}
                            className="p-2 rounded-full bg-white/10 text-white disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                            <ChevronLeft className="h-5 w-5" />
                        </Button>
                        <span className="text-sm text-white/50">
                            {activeCard + 1} of {totalColumns}
                        </span>
                        <Button unstyled type="submit"
                            onClick={() => setActiveCard(Math.min(totalColumns - 1, activeCard + 1))}
                            disabled={activeCard === totalColumns - 1}
                            className="p-2 rounded-full bg-white/10 text-white disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                            <ChevronRight className="h-5 w-5" />
                        </Button>
                    </div>
                </div>

                {/* Desktop View - Full Table */}
                <div className="hidden lg:block overflow-hidden rounded-2xl border border-white/10 bg-brand-900/50">
                    <Table aria-labelledby={headingId}>
                        <TableHeader>
                            <TableRow className="border-white/10">
                                <TableHead scope="col" className="w-1/3 p-6 text-sm font-medium uppercase tracking-wider text-white/70">
                                    Feature
                                </TableHead>
                                {showUnionNational && (
                                    <TableHead scope="col" className="w-1/3 p-6 text-center">
                                        <div className="inline-flex flex-col items-center">
                                            <span className="text-lg font-semibold text-gold-200 font-heading">
                                                {unionNationalLabel}
                                            </span>
                                            {badge && (
                                                <span className="mt-1 text-xs text-gold-400">
                                                    {badge}
                                                </span>
                                            )}
                                        </div>
                                    </TableHead>
                                )}
                                {competitors.map((competitor, index) => (
                                    <TableHead scope="col" key={index} className="w-1/3 p-6 text-center">
                                        <span className="text-lg font-medium text-white/70">
                                            {competitor}
                                        </span>
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {features.map((feature, index) => (
                                <TableRow
                                    key={index} 
                                    className={cn(
                                        "border-b border-white/5",
                                        index % 2 === 0 ? "bg-white/[0.02]" : "bg-transparent"
                                    )}
                                >
                                    <TableHead scope="row" className="p-6">
                                        <span className="text-white font-medium">
                                            {feature.featureName}
                                        </span>
                                    </TableHead>
                                    {showUnionNational && (
                                        <TableCell className="p-6 text-center">
                                            <div className="flex items-center justify-center">
                                                <UnionValue 
                                                    value={feature.unionValue} 
                                                    highlight={feature.unionHighlight}
                                                    isCheckmark={feature.isCheckmark}
                                                />
                                            </div>
                                        </TableCell>
                                    )}
                                    {feature.competitorValues?.map((value, cIndex) => (
                                        <TableCell key={cIndex} className="p-6 text-center">
                                            <div className="flex items-center justify-center">
                                                <CompetitorValue 
                                                    value={value} 
                                                    isCheckmark={feature.isCheckmark}
                                                />
                                            </div>
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>

                {cta && (
                    <div className="mt-12 text-center">
                        <Button asChild unstyled><Link
                            href={cta.url}
                            className="inline-flex items-center gap-2 rounded-full bg-gold-500 px-8 py-4 text-base font-semibold text-brand-950 transition-all hover:bg-gold-400 hover:shadow-lg hover:shadow-gold-500/20"
                        >
                            {cta.text}
                            <ArrowRight className="h-5 w-5" />
                        </Link></Button>
                    </div>
                )}
            </div>
        </section>
    );
}

interface ComparisonCardProps {
    title: string;
    features: Feature[];
    isUnion: boolean;
    competitorIndex?: number;
    isHighlighted?: boolean;
}

function ComparisonCard({ title, features, isUnion, isHighlighted, competitorIndex = 0 }: ComparisonCardProps) {
    return (
        <div className={cn(
            "rounded-2xl border overflow-hidden",
            isHighlighted 
                ? "border-gold-500/50 bg-brand-800/50 shadow-lg shadow-gold-500/10" 
                : "border-white/10 bg-brand-900/30"
        )}>
            <div className={cn(
                "p-6 text-center border-b",
                isHighlighted ? "border-gold-500/30 bg-gold-500/10" : "border-white/10"
            )}>
                <h3 className={cn(
                    "text-xl font-semibold font-heading",
                    isHighlighted ? "text-gold-200" : "text-white/70"
                )}>
                    {title}
                </h3>
            </div>
            <div className="divide-y divide-white/5">
                {features.map((feature, index) => (
                    <div key={index} className="p-4">
                        <div className="text-xs text-white/40 mb-2 uppercase tracking-wider">
                            {feature.featureName}
                        </div>
                        <div className="flex items-center justify-center">
                            {isUnion ? (
                                <UnionValue 
                                    value={feature.unionValue} 
                                    highlight={feature.unionHighlight}
                                    isCheckmark={feature.isCheckmark}
                                />
                            ) : feature.competitorValues?.[competitorIndex] && (
                                <CompetitorValue 
                                    value={feature.competitorValues[competitorIndex]}
                                    isCheckmark={feature.isCheckmark}
                                />
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

interface ComparisonGridProps {
    comparisons: ComparisonTable[];
    className?: string;
}

export function ComparisonGrid({ comparisons, className }: ComparisonGridProps) {
    if (!comparisons || comparisons.length === 0) return null;

    return (
        <div className={cn("space-y-16", className)}>
            {comparisons.map((comparison) => (
                <ComparisonSection key={comparison._id} comparison={comparison} />
            ))}
        </div>
    );
}
