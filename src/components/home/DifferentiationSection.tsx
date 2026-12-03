"use client";

import { RevealOnScroll } from "@/components/ui/RevealOnScroll";
import { cn } from "@/lib/utils";
import {
    X, Check, ShieldCheck, PhoneOff, UserCheck,
    Users, Headphones, ArrowRight, ChevronRight
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { safeHref } from "@/lib/security/content-urls";
import { Button } from "@/components/ui/Button";

interface DifferentiationSectionProps {
    data?: {
        eyebrow?: string;
        title?: string;
        titleHighlight?: string;
        subtitle?: string;
        competitorItems?: Array<{ title?: string; description?: string }>;
        ourItems?: Array<{ title?: string; description?: string }>;
        ctaText?: string;
        ctaPrimary?: string;
        ctaSecondary?: string;
        ctaUrl?: string;
    };
}

const defaultData = {
    eyebrow: "Elite Strategy. Personalized Leadership.",
    title: "The Advisory Advantage.",
    titleHighlight: "",
    subtitle: "Most CPAs are 'reactive filers' reporting on the past. We are 'proactive advisors' architecting your financial future.",
    competitorItems: [
        { title: "Reactive Filing", description: "Only hear from them in April when it's already too late to save" },
        { title: "Generic Generalists", description: "Treats a high-growth business like a standard retail shop" },
        { title: "Transactional Service", description: "Call center support with no deep understanding of your goals" },
        { title: "Compliance Only", description: "Checking boxes without looking for strategic tax advantages" },
    ],
    ourItems: [
        { title: "Proactive Strategy", description: "Monthly checkpoints to execute savings before the year ends" },
        { title: "Boutique Advisory", description: "Personalized leadership and direct access to your strategist" },
        { title: "S-Corp Tax Advantage", description: "Proprietary system to optimize payroll and tax liability" },
        { title: "Full Visibility", description: "Digital vault access to all your documents and real-time KPIs" },
    ],
    ctaText: "Ready for a partner that actually plans?",
    ctaPrimary: "Book Strategy Call",
    ctaSecondary: "Meet the Team",
    ctaUrl: "/contact",
};

export function DifferentiationSection({ data }: DifferentiationSectionProps) {
    const content = { ...defaultData, ...data };

    const competitorItems = [
        { icon: X, key: 0, title: content.competitorItems?.[0]?.title || defaultData.competitorItems?.[0]?.title || "", description: content.competitorItems?.[0]?.description || defaultData.competitorItems?.[0]?.description || "" },
        { icon: Users, key: 1, title: content.competitorItems?.[1]?.title || defaultData.competitorItems?.[1]?.title || "", description: content.competitorItems?.[1]?.description || defaultData.competitorItems?.[1]?.description || "" },
        { icon: PhoneOff, key: 2, title: content.competitorItems?.[2]?.title || defaultData.competitorItems?.[2]?.title || "", description: content.competitorItems?.[2]?.description || defaultData.competitorItems?.[2]?.description || "" },
        { icon: X, key: 3, title: content.competitorItems?.[3]?.title || defaultData.competitorItems?.[3]?.title || "", description: content.competitorItems?.[3]?.description || defaultData.competitorItems?.[3]?.description || "" },
    ];

    const ourItems = [
        { icon: Check, key: 0, title: content.ourItems?.[0]?.title || defaultData.ourItems?.[0]?.title || "", description: content.ourItems?.[0]?.description || defaultData.ourItems?.[0]?.description || "" },
        { icon: UserCheck, key: 1, title: content.ourItems?.[1]?.title || defaultData.ourItems?.[1]?.title || "", description: content.ourItems?.[1]?.description || defaultData.ourItems?.[1]?.description || "" },
        { icon: Check, key: 2, title: content.ourItems?.[2]?.title || defaultData.ourItems?.[2]?.title || "", description: content.ourItems?.[2]?.description || defaultData.ourItems?.[2]?.description || "" },
        { icon: ShieldCheck, key: 3, title: content.ourItems?.[3]?.title || defaultData.ourItems?.[3]?.title || "", description: content.ourItems?.[3]?.description || defaultData.ourItems?.[3]?.description || "" },
    ];

    return (
        <section className="py-16 sm:py-20 lg:py-24 bg-white relative overflow-hidden border-b border-slate-100">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

                {/* Header */}
                <RevealOnScroll className="mb-12 lg:mb-16 max-w-3xl">
                    <div className="mb-4">
                        <span className="text-xs font-bold uppercase tracking-[0.2em] text-gold-600 font-body">
                            {content.eyebrow}
                        </span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-bold tracking-tight text-brand-900 font-heading leading-[1.1]">
                        {content.title} <br className="hidden sm:block" />
                        {content.titleHighlight && (
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold-500 to-gold-700">
                                {content.titleHighlight}
                            </span>
                        )}
                    </h2>
                    <p className="text-slate-600 mt-6 max-w-2xl text-base md:text-lg lg:text-xl leading-relaxed font-sans">
                        {content.subtitle}
                    </p>
                </RevealOnScroll>

                {/* Comparison Grid - Mobile: Swipeable Carousel | Desktop: Grid */}
                <div className="relative">
                    <div
                        className={cn(
                            "flex overflow-x-auto snap-x snap-mandatory pt-8 pb-6 -mx-4 px-4 space-x-4",
                            "md:grid md:grid-cols-2 md:gap-8 lg:gap-10 xl:gap-12",
                            "md:space-x-0 md:pb-0 md:mx-0 md:px-8 md:overflow-visible",
                            "no-scrollbar items-stretch",
                            "max-w-lg sm:max-w-xl md:max-w-4xl lg:max-w-5xl xl:max-w-6xl mx-auto"
                        )}
                    >

                        {/* Left Column: Competitors */}
                        <RevealOnScroll delay={100} className="h-full shrink-0 snap-center w-[320px] sm:w-[380px] md:w-auto">
                            <div
                                className={cn(
                                    "bg-slate-50 border border-slate-200 rounded-2xl p-6 lg:p-8 xl:p-10",
                                    "h-full relative overflow-hidden",
                                    "transition-all duration-300 hover:shadow-lg hover:border-slate-300"
                                )}
                            >
                                {/* Background decoration */}
                                <div className="absolute top-0 right-0 w-32 h-32 bg-slate-200/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

                                <div className="flex items-center gap-3 mb-6 lg:mb-8 min-h-[64px] lg:min-h-[72px]">
                                    <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl bg-slate-200 flex items-center justify-center text-slate-500">
                                        <Headphones className="w-5 h-5 lg:w-6 lg:h-6" />
                                    </div>
                                    <h3 className="text-lg lg:text-xl font-bold text-slate-500 font-heading">
                                        Other Firms
                                    </h3>
                                </div>

                                <ul className="space-y-5 lg:space-y-6">
                                    {competitorItems.map((item, index) => (
                                        <li key={index} className="flex items-start gap-4 transition-transform duration-200 lg:hover:translate-x-1">
                                            <item.icon className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                                            <div>
                                                <strong className="block text-slate-700 font-bold text-sm md:text-base">
                                                    {item.title}
                                                </strong>
                                                <p className="text-sm md:text-base text-slate-500 mt-1 leading-relaxed">
                                                    {item.description}
                                                </p>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </RevealOnScroll>

                        {/* Right Column: Union National Tax (emphasized) */}
                        <RevealOnScroll delay={200} className="h-full shrink-0 snap-center w-[320px] sm:w-[380px] md:w-auto">
                            <div
                                className={cn(
                                    "bg-brand-900 border border-gold-500/40 rounded-2xl p-6 lg:p-8 xl:p-10",
                                    "h-full relative overflow-hidden shadow-2xl",
                                    "ring-1 ring-gold-500/30 lg:ring-2 lg:ring-gold-500/40",
                                    "transition-all duration-300",
                                    "hover:shadow-[0_0_40px_rgba(212,175,55,0.3)] hover:border-gold-500/60 group"
                                )}
                            >
                                {/* Gold glow effects */}
                                <div className="absolute top-0 right-0 w-64 h-64 bg-gold-500/10 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2" />
                                <div className="absolute bottom-0 left-0 w-64 h-64 bg-gold-500/5 rounded-full blur-[80px] translate-y-1/2 -translate-x-1/2" />

                                <div className="relative z-10">
                                    <div className="flex items-center gap-3 mb-6 lg:mb-8 min-h-[64px] lg:min-h-[72px]">
                                        <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl bg-gold-500 flex items-center justify-center text-brand-900 shadow-lg shadow-gold-500/20">
                                            <ShieldCheck className="w-5 h-5 lg:w-6 lg:h-6" />
                                        </div>
                                        <div>
                                            <h3 className="text-lg lg:text-xl font-bold text-white font-heading">
                                                Union National Tax
                                            </h3>
                                            <span className="text-xs font-bold text-gold-500 uppercase tracking-wider">
                                                Recommended
                                            </span>
                                        </div>
                                    </div>

                                    <ul className="space-y-5 lg:space-y-6">
                                        {ourItems.map((item, index) => (
                                            <li key={index} className="flex items-start gap-4 transition-transform duration-200 lg:hover:translate-x-1">
                                                <div className="w-5 h-5 rounded-full bg-gold-500/20 flex items-center justify-center shrink-0 mt-0.5">
                                                    <item.icon className="w-3 h-3 text-gold-500" />
                                                </div>
                                                <div>
                                                    <strong className="block text-white font-bold text-sm md:text-base">
                                                        {item.title}
                                                    </strong>
                                                    <p className="text-sm md:text-base text-slate-300 mt-1 leading-relaxed">
                                                        {item.description}
                                                    </p>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </RevealOnScroll>
                    </div>


                </div>

                {/* Bottom CTA */}
                <RevealOnScroll delay={300} className="mt-12 lg:mt-16 text-center">
                    <div className="max-w-2xl mx-auto">
                        <p className="text-slate-600 mb-6 text-base md:text-lg">
                            {content.ctaText}
                        </p>

                        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                            <Button asChild unstyled><Link
                                href={safeHref(content.ctaUrl) || "/contact"}
                                aria-label={content.ctaPrimary}
                                className={cn(
                                    "inline-flex items-center justify-center gap-2",
                                    "px-8 py-4 bg-gold-500 hover:bg-gold-600",
                                    "text-brand-900 font-semibold rounded-xl",
                                    "shadow-lg shadow-gold-500/25 hover:shadow-gold-500/40",
                                    "transition-all duration-300",
                                    "text-base md:text-lg",
                                    "cursor-pointer"
                                )}
                            >
                                {content.ctaPrimary}
                                <ArrowRight className="w-5 h-5" />
                            </Link></Button>

                            <Link
                                href="/about"
                                aria-label={content.ctaSecondary}
                                className={cn(
                                    "inline-flex items-center gap-2",
                                    "text-brand-900 hover:text-gold-600",
                                    "font-medium transition-colors duration-200",
                                    "text-base cursor-pointer"
                                )}
                            >
                                {content.ctaSecondary}
                                <ChevronRight className="w-4 h-4" />
                            </Link>
                        </div>
                    </div>
                </RevealOnScroll>
            </div>
        </section>
    );
}
