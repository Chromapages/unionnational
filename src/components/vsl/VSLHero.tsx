"use client";

import React from "react";
import { Phone, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import VideoEmbed from "@/components/ui/VideoEmbed";
import { isGenericApplication } from "@/lib/application-link";
import { safeHref } from "@/lib/security/content-urls";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

interface VSLHeroProps {
    badge?: string;
    headline?: string;
    subheadline?: string;
    videoUrl?: string;
    videoPoster?: string;
    ctaText?: string;
    ctaUrl?: string;
}

export function VSLHero({
    badge,
    headline,
    subheadline,
    videoUrl,
    videoPoster,
    ctaText,
    ctaUrl,
}: VSLHeroProps) {
    const t = useTranslations("VSL.hero");
    const CtaLink = isGenericApplication(ctaUrl) || /^\/(?:en|es)(?:[/?#]|$)/.test(ctaUrl || "") ? NextLink : Link;
    return (
        <section className="relative overflow-hidden bg-[#050A14] pt-12 pb-14 md:pt-24 md:pb-24 px-4">
            {/* Fintech Grid & Gradient Background */}
            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_0%,rgba(34,197,94,0.08)_0%,transparent_70%)]" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_40%_at_80%_60%,rgba(59,130,246,0.06)_0%,transparent_60%)]" />
                <div
                    className="absolute inset-0 opacity-[0.03]"
                    style={{
                        backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
                        backgroundSize: '60px 60px'
                    }}
                />
            </div>

            <div className="relative max-w-5xl mx-auto flex flex-col items-center">
                {/* Badge */}
                {badge && (
                    <Badge asChild variant="inverse" className="mb-8 border-emerald-400/40 px-4 py-1.5 font-body font-bold uppercase tracking-wider text-emerald-300">
                        <span>
                            {badge}
                        </span>
                    </Badge>
                )}

                {/* Headline */}
                <h1
                    className="text-3xl sm:text-4xl md:text-6xl lg:text-7xl font-black text-white text-center leading-[1.05] mb-8 font-heading tracking-tighter"
                >
                    <span className="text-white">
                        {headline || t("headline")}
                    </span>
                </h1>

                {/* Subheadline */}
                <p
                    className="text-lg md:text-xl text-slate-400 text-center max-w-2xl mb-12 leading-relaxed"
                >
                    {subheadline || t("description")}
                </p>

                {videoUrl && (
                    <div className="w-full aspect-video rounded-2xl overflow-hidden border border-white/10 mb-10">
                        <VideoEmbed videoUrl={videoUrl} posterImage={videoPoster} />
                    </div>
                )}

                {/* CTA Section */}
                <div
                    className="w-full flex flex-col md:flex-row items-center justify-center gap-4"
                >
                    <CtaLink
                        href={safeHref(ctaUrl) || "#cta"}
                        referrerPolicy={isGenericApplication(ctaUrl) ? "no-referrer" : undefined}
                        className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white w-full md:w-auto px-5 sm:px-12 py-5 text-center whitespace-normal bg-emerald-500 hover:bg-emerald-400 text-black font-black text-lg rounded-xl shadow-[0_0_30px_rgba(34,197,94,0.3)] transition-all hover:translate-y-[-2px] flex items-center justify-center gap-2 group"
                    >
                        {ctaText || t("book")}
                        <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </CtaLink>

                    <Button asChild unstyled><Link
                        href="tel:+13854255410"
                        className="w-full md:w-auto px-5 sm:px-12 py-5 text-center whitespace-normal bg-white/5 hover:bg-white/10 text-white font-bold text-lg rounded-xl border border-white/15 transition-all flex items-center justify-center gap-2"
                    >
                        <Phone className="w-5 h-5" />
                        {t("call")}
                    </Link></Button>
                </div>

            </div>
        </section>
    );
}
