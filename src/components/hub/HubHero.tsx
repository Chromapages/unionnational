"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Image from "next/image";
import { ArrowRight, BookOpen, Building2 } from "lucide-react";
import { RevealOnScroll } from "@/components/ui/RevealOnScroll";
import { urlFor } from "@/sanity/lib/image";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

interface Playbook {
    _id: string;
    slug: string;
    title: string;
    description?: string;
    coverImage?: {
        asset: { _ref: string; _type: "reference" } | { url: string };
        alt?: string;
    };
    isFeatured?: boolean;
    chapterCount?: number;
}

interface Industry {
    _id: string;
    slug: string;
    title: string;
    description?: string;
    heroImage?: {
        asset: { _ref: string; _type: "reference" } | { url: string };
        alt?: string;
    };
    painPoints?: string[];
}

interface HubHeroProps {
    title: string;
    subtitle: string;
    featuredPlaybooks?: Playbook[];
    industryVerticals?: Industry[];
    children?: React.ReactNode;
    industryIndex?: boolean;
}

interface PlaybookCardProps {
    playbook: Playbook;
    className?: string;
}

function PlaybookCard({ playbook, className }: PlaybookCardProps) {
    const spanish = useLocale() === "es";
    return (
        <Link
            href={playbook.slug === "s-corp-playbook" ? "/hub/s-corp-playbook" : `/hub/playbooks/${encodeURIComponent(playbook.slug)}`}
            className={cn(
                "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-brand-950/40 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-glow-gold",
                className
            )}
        >
            {playbook.coverImage ? (
                <div className="relative h-48 overflow-hidden">
                    <Image
                        src={urlFor(playbook.coverImage).url()}
                        alt={playbook.coverImage.alt || playbook.title}
                        fill
                        sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-brand-950 via-brand-950/40 to-transparent" />
                </div>
            ) : (
                <div className="h-48 bg-brand-900/60" />
            )}
            <div className="flex flex-1 flex-col p-6">
                {playbook.isFeatured && (
                    <Badge variant="inverse" className="mb-3 px-2.5 py-1 font-bold uppercase tracking-wider text-gold-300">
                        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-gold-400" />
                        {spanish ? "Destacado" : "Featured"}
                    </Badge>
                )}
                <h3 className="font-heading text-xl font-bold text-white transition-colors duration-300 group-hover:text-gold-200">
                    {playbook.title}
                </h3>
                {playbook.description && (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-white/70 font-sans">
                        {playbook.description}
                    </p>
                )}
                {playbook.chapterCount !== undefined && (
                    <p className="mt-auto pt-4 text-xs uppercase tracking-[0.15em] text-white/50">
                        {playbook.chapterCount} {spanish ? (playbook.chapterCount === 1 ? "capítulo" : "capítulos") : (playbook.chapterCount === 1 ? "chapter" : "chapters")}
                    </p>
                )}
            </div>
        </Link>
    );
}

interface IndustryCardProps {
    industry: Industry;
    className?: string;
}

function IndustryCard({ industry, className }: IndustryCardProps) {
    const t = useTranslations("Hub");
    return (
        <Link
            href={`/hub/industries/${industry.slug}`}
            className={cn(
                "group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-brand-950/40 p-6 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-glow-gold",
                className
            )}
        >
            <div>
                {industry.heroImage ? (
                    <div className="relative -mx-6 -mt-6 mb-4 h-32 overflow-hidden">
                        <Image
                            src={urlFor(industry.heroImage).url()}
                            alt={industry.heroImage.alt || industry.title}
                            fill
                            sizes="(min-width: 1024px) 300px, (min-width: 768px) 50vw, 100vw"
                            className="object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-brand-950 to-transparent" />
                    </div>
                ) : (
                    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gold-500/20">
                        <Building2 className="h-8 w-8 text-gold-400" />
                    </div>
                )}
                <h3 className="font-heading text-xl font-bold text-white transition-colors duration-300 group-hover:text-gold-200">
                    {industry.title}
                </h3>
                {industry.description && (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-white/70 font-sans">
                        {industry.description}
                    </p>
                )}
            </div>
            <div className="mt-6 flex items-center justify-between">
                {industry.painPoints && industry.painPoints.length > 0 && (
                    <span className="text-xs text-white/50">
                        {t("painPointsAddressed", { count: industry.painPoints.length })}
                    </span>
                )}
                <span className="flex items-center gap-1 text-sm font-medium text-gold-200 transition-transform duration-300 group-hover:translate-x-1">
                    {t("explore")}
                    <ArrowRight className="h-4 w-4" />
                </span>
            </div>
        </Link>
    );
}

export function HubHero({ title, subtitle, featuredPlaybooks = [], industryVerticals = [], children, industryIndex = false }: HubHeroProps) {
    const t = useTranslations("Hub");
    const spanish = useLocale() === "es";
    const hasPlaybooks = featuredPlaybooks.some(book => book.slug === "s-corp-playbook");

    return (
        <section className="relative overflow-hidden bg-forest-gradient pt-32 pb-20 text-white">
            <div className="absolute inset-0">
                <div className="absolute -top-32 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-brand-500/20 blur-[140px]" />
                <div className="absolute bottom-0 right-0 h-[260px] w-[260px] translate-x-1/3 translate-y-1/3 rounded-full bg-gold-500/15 blur-[120px]" />
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
            </div>

            <div className="relative z-10 mx-auto max-w-7xl px-6">
                <div className="space-y-6">
                    <Badge variant="inverse" className="px-3 py-1 font-sans font-bold uppercase tracking-wider text-gold-100">
                        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-gold-400" />
                        {t("badge")}
                    </Badge>
                    <h1 className="text-4xl font-bold tracking-tighter text-white md:text-5xl lg:text-6xl font-heading leading-[1.1]">
                        {title}
                    </h1>
                    <p className="max-w-xl text-lg text-white/70 font-sans leading-relaxed">
                        {subtitle}
                    </p>
                    <div className="flex flex-wrap gap-4 pt-2">
                        {hasPlaybooks ? (
                            <Button asChild unstyled><Link
                                href="/hub/s-corp-playbook"
                                className="inline-flex items-center gap-2 rounded-full bg-gold-500 px-6 py-3 text-sm font-semibold text-brand-950 transition-all hover:bg-gold-400"
                            >
                                <BookOpen className="h-4 w-4" />
                                {t("browsePlaybooks")}
                            </Link></Button>
                        ) : (
                            <Button asChild unstyled><Link href="/resources" className="inline-flex items-center gap-2 rounded-full bg-gold-500 px-6 py-3 text-sm font-semibold text-brand-950 transition-all hover:bg-gold-400">{spanish ? "Ver recursos" : "Browse resources"}</Link></Button>
                        )}
                        <Button asChild unstyled><Link
                            href={industryIndex ? "/industries" : "/hub/industries"}
                            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-white/10"
                        >
                            <Building2 className="h-4 w-4" />
                            {industryIndex ? (spanish ? "Servicios por sector" : "Industry services") : t("industryGuides")}
                        </Link></Button>
                    </div>
                </div>
                {children}

                {featuredPlaybooks.length > 0 && (
                    <RevealOnScroll>
                        <div className="mt-16">
                            <div className="mb-6 flex items-center justify-between">
                                <h2 className="text-2xl font-bold text-white font-heading tracking-tighter leading-[1.1]">{spanish ? "Guías destacadas" : "Featured playbooks"}</h2>

                            </div>
                            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                                {featuredPlaybooks.map((playbook) => (
                                    <PlaybookCard key={playbook._id} playbook={playbook} />
                                ))}
                            </div>
                        </div>
                    </RevealOnScroll>
                )}

                {industryVerticals.length > 0 && (
                    <RevealOnScroll>
                        <div className="mt-16">
                            <div className="mb-6 flex items-center justify-between">
                                <h2 className="text-2xl font-bold text-white font-heading tracking-tighter leading-[1.1]">{t("industryGuides")}</h2>
                                {!industryIndex && <Link
                                    href="/hub/industries"
                                    className="flex items-center gap-1 text-sm font-medium text-gold-200 hover:underline"
                                >
                                    {spanish ? "Ver todas" : "View all"}
                                    <ArrowRight className="h-4 w-4" />
                                </Link>}
                            </div>
                            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                                {industryVerticals.map((industry) => (
                                    <IndustryCard key={industry._id} industry={industry} />
                                ))}
                            </div>
                        </div>
                    </RevealOnScroll>
                )}
            </div>
        </section>
    );
}
