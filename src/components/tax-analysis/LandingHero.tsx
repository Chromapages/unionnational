import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";

interface LandingHeroProps {
    badge: string;
    title: string;
    titleHighlight: string;
    subtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    trustSignals: string[];
    industry: "construction" | "real-estate" | "hospitality";
    locale: string;
}

export function LandingHero({ badge, title, titleHighlight, subtitle, ctaPrimary, ctaSecondary, trustSignals, industry, locale }: LandingHeroProps) {
    return (
        <section className="relative overflow-hidden bg-brand-950 px-5 py-12 lg:py-24">
            <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(184,134,11,0.10),transparent_70%)]" />
            {industry === "construction" && <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(white_1px,transparent_1px),linear-gradient(to_right,white_1px,transparent_1px)] bg-size-[48px_48px] opacity-10" />}
            <div className="relative max-w-6xl mx-auto text-center">
                <Badge variant="inverse" className="mb-6 px-4 py-2 text-gold-300">
                    {badge}
                </Badge>
                <h1 className="text-3xl sm:text-5xl lg:text-7xl font-heading font-bold text-white tracking-tight leading-tight text-balance wrap-anywhere">
                    {title} <span className="block text-gold-200">{titleHighlight}</span>
                </h1>
                <p className="text-base sm:text-xl text-brand-100 max-w-3xl mx-auto my-7 leading-relaxed text-pretty">
                    {subtitle}
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8">
                    <a href="#get-started" className="inline-flex items-center justify-center gap-3 rounded-xl bg-gold-500 px-5 py-4 text-brand-950 font-bold hover:bg-gold-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                        {ctaPrimary}
                        <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
                    </a>
                    <Link href={`/${locale}/tax-savings-analysis`} className="inline-block py-3 text-white font-semibold underline underline-offset-4 hover:text-gold-300">
                        {ctaSecondary}
                    </Link>
                </div>
                <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-semibold text-brand-100">
                    {trustSignals.map(signal => (
                        <li key={signal} className="flex items-center gap-2">
                            <span aria-hidden="true" className="size-1.5 rounded-full bg-gold-400" />
                            {signal}
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
