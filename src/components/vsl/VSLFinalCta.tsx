"use client";

import React from "react";
import { useLocale } from "next-intl";
import { applicationUrl, applicationLabel } from "@/lib/application-link";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { LuxuryTravelIncentive } from "@/components/ui/LuxuryTravelIncentive";

interface VSLFinalCtaProps {
  headline?: string;
  subtext?: string;
  primaryAction?: { href: string; label: string };
}

export function VSLFinalCta({ headline, subtext, primaryAction }: VSLFinalCtaProps) {
  const locale = useLocale();
  const spanish = locale === "es";
  const defaultHeadline = primaryAction
    ? (spanish ? "¿Qué necesita su restaurante?" : "What does your restaurant need?")
    : (spanish ? "¿Desea enviar una solicitud?" : "Ready to apply?");
  const defaultSubtext = primaryAction
    ? (spanish ? "Use el formulario para solicitar una consulta sobre su restaurante." : "Use the form to request a consultation about your restaurant.")
    : (spanish ? "Complete la solicitud para contarnos sobre su negocio." : "Complete the application form to tell us about your business.");

  return (
    <section id="cta" className="scroll-mt-24 py-24 md:py-40 bg-[#050A14] relative overflow-hidden border-t border-white/5">
      {/* Background Accent */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-full bg-[radial-gradient(circle_at_50%_100%,rgba(34,197,94,0.1)_0%,transparent_50%)]" />
      </div>

      <div className="max-w-5xl mx-auto px-4 relative z-10 text-center">
        <div>
          <div className="font-body text-[11px] font-bold text-emerald-500 tracking-[0.2em] uppercase mb-8">
            {spanish ? "Último paso" : "Final step"}
          </div>
          <h2 className="text-3xl md:text-6xl font-black text-white font-heading mb-8 leading-[1.05] tracking-tighter">
            {headline || defaultHeadline}
          </h2>
          <p className="text-lg md:text-2xl text-slate-400 max-w-3xl mx-auto mb-16 leading-relaxed">
            {subtext || defaultSubtext}
          </p>

          {/* CTA Button */}
          <div className="mb-20">
            <Link
              href={primaryAction?.href ?? applicationUrl(locale)}
              referrerPolicy={primaryAction ? undefined : "no-referrer"}
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white inline-flex items-center gap-3 px-5 sm:px-12 py-6 max-w-full whitespace-normal bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xl rounded-2xl shadow-[0_0_40px_rgba(34,197,94,0.3)] transition-all hover:translate-y-[-4px] group"
            >
              {primaryAction?.label ?? applicationLabel(locale)}
              <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
            </Link>

          </div>

        </div>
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
