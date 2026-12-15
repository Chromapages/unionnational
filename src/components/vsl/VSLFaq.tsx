"use client";

import { Link } from "@/i18n/navigation";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/Accordion";

interface VSLFaqProps {
  related: { href: string; label: string };
  faqs: { question: string; answer: string }[];
}

export function VSLFaq({ faqs, related }: VSLFaqProps) {
  const t = useTranslations("VSL.faq");

  return (
    <section className="py-14 md:py-24 bg-[#050A14] overflow-hidden">
      <div className="max-w-6xl mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-8 lg:gap-24">
          <div className="flex flex-col">
            <div className="font-body text-[11px] font-bold text-emerald-500 tracking-[0.2em] uppercase mb-4">
              {t("badge")}
            </div>
            <h2 className="text-3xl lg:text-4xl font-black text-white leading-tight tracking-tight mb-4">
              {t("title")}
            </h2>
            <Link
              href={related.href}
              className="text-emerald-300 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              {related.label}
            </Link>
          </div>

          <Accordion type="single" collapsible defaultValue="0" className="flex flex-col border-t border-white/10">
            {faqs.map((faq, index) => (
              <AccordionItem key={index} value={String(index)} className="border-b border-white/10">
                <AccordionTrigger className="flex items-center justify-between gap-4 py-6 focus-visible:outline-gold-300">
                  <span className="text-lg font-bold text-white transition-colors group-hover:text-emerald-400 group-data-[state=open]:text-emerald-400 motion-reduce:transition-none">{faq.question}</span>
                  <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-slate-500 transition-transform duration-300 group-data-[state=open]:rotate-180 group-data-[state=open]:text-emerald-400 motion-reduce:transition-none" />
                </AccordionTrigger>
                <AccordionContent animated>
                  <p className="pb-8 text-[15px] leading-relaxed text-slate-400">{faq.answer}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
}
