"use client";

import React from "react";
import { motion } from "framer-motion";
import { ChevronRight, ShieldCheck, Clock, Calendar } from "lucide-react";
import { Link } from "@/i18n/navigation";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { LuxuryTravelIncentive } from "@/components/ui/LuxuryTravelIncentive";

interface VSLFinalCtaProps {
  headline?: string;
  subtext?: string;
  industry: string;
  primaryAction?: { href: string; label: string };
}

export function VSLFinalCta({ headline, subtext, industry, primaryAction }: VSLFinalCtaProps) {
  const t = useTranslations("VSL.final");
  const CtaLink = /^\/(?:en|es)(?:[/?#]|$)/.test(primaryAction?.href || "") ? NextLink : Link;
  const industryKey = ["construction", "restaurants", "real-estate", "tax-resolution"].includes(industry) ? industry : "default";
  const defaultHeadline = t("headline", { industry: t(`industries.${industryKey}`) });
  const defaultSubtext = t("description");

  return (
    <section id="cta" className="py-24 md:py-40 bg-[#050A14] relative overflow-hidden border-t border-white/5">
      {/* Background Accent */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-full bg-[radial-gradient(circle_at_50%_100%,rgba(34,197,94,0.1)_0%,transparent_50%)]" />
      </div>

      <div className="max-w-5xl mx-auto px-4 relative z-10 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <div className="font-body text-[11px] font-bold text-emerald-500 tracking-[0.2em] uppercase mb-8">
            {t("badge")}
          </div>
          <h2 className="text-4xl md:text-7xl font-black text-white font-heading mb-8 leading-[1.05] tracking-tighter">
            {headline || defaultHeadline}
          </h2>
          <p className="text-lg md:text-2xl text-slate-400 max-w-3xl mx-auto mb-16 leading-relaxed">
            {subtext || defaultSubtext}
          </p>

          {/* CTA Button */}
          <div className="mb-20">
            <CtaLink
              href={primaryAction?.href ?? "/apply"}
              className="inline-flex items-center gap-3 px-12 py-7 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xl rounded-2xl shadow-[0_0_40px_rgba(34,197,94,0.3)] transition-all hover:translate-y-[-4px] group"
            >
              {primaryAction?.label ?? t("book")}
              <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
            </CtaLink>

            <div className="mt-12 flex flex-col md:flex-row items-center justify-center gap-8 text-slate-500 font-bold text-sm tracking-widest">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-500/60" />
                {t("obligation")}
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="w-5 h-5 text-emerald-500/60" />
                {t("duration")}
              </div>
              <div className="flex items-center gap-2.5">
                <Calendar className="w-5 h-5 text-emerald-500/60" />
                {t("availability")}
              </div>
            </div>
          </div>

        </motion.div>
      </div>

      {/* Luxury Travel Incentive - full width outside constrained container */}
      <div className="relative z-10 px-4 mt-0">
        <div className="bg-white/[0.03] border border-white/[0.08] p-1 rounded-3xl backdrop-blur-sm">
          <LuxuryTravelIncentive />
        </div>
      </div>
    </section>
  );
}
