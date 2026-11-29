"use client";

import React from "react";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";

interface VSLClientResultsProps {
    headline?: string;
    description?: string;
}

export function VSLClientResults({ headline, description }: VSLClientResultsProps) {
    const t = useTranslations("VSL.results");
    const stats = t.raw("stats") as { value: string; suffix: string; label: string }[];
    const industries = t.raw("industries") as string[];

    return (
        <section className="w-full bg-[#050A14] py-24 md:py-32 border-t border-white/5">
            <div className="max-w-6xl mx-auto px-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24 items-center mb-20">
                    <div>
                        <div className="font-body text-[11px] font-bold text-emerald-500 tracking-[0.2em] uppercase mb-4">
                            {t("badge")}
                        </div>
                        <h2 className="text-4xl lg:text-6xl font-black text-white leading-[1.05] tracking-tight mb-8">
                            {headline || t("headline")}
                        </h2>
                        <p className="text-slate-400 text-lg leading-relaxed max-w-xl">
                            {description || t("description")}
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 md:gap-6">
                        {stats.map((stat, idx) => (
                            <motion.div
                                key={idx}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: idx * 0.1 }}
                                className="bg-white/5 border border-white/10 p-6 md:p-8 rounded-xl"
                            >
                                <div className="text-3xl md:text-5xl font-black text-white font-data tabular-nums tracking-tighter mb-2">
                                    {stat.value}<span className="text-emerald-500">{stat.suffix}</span>
                                </div>
                                <div className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-widest leading-tight">
                                    {stat.label}
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>

                {/* Logo/Brand Marquee Overlay */}
                <div className="pt-12 border-t border-white/5">
                    <div className="flex flex-wrap justify-center md:justify-between items-center gap-8 md:gap-12 opacity-30 grayscale hover:grayscale-0 transition-all duration-500">
                        {industries.map(label => <span key={label} className="font-body text-sm font-bold text-white tracking-widest">{label}</span>)}
                    </div>
                </div>
            </div>
        </section>
    );
}
