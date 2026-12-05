"use client";

import { RevealOnScroll } from "@/components/ui/RevealOnScroll";
import { Plus } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/Accordion";

interface FAQItem {
    question: string;
    answer: string;
}

interface FAQAccordionProps {
    items: FAQItem[];
    title?: string;
    className?: string;
}

export function FAQAccordion({ items, title = "Common Questions", className }: FAQAccordionProps) {
    return (
        <section className={`py-24 ${className}`}>
            <div className="max-w-3xl mx-auto px-6">
                <RevealOnScroll>
                    <h2 className="text-2xl font-bold text-brand-900 tracking-tight mb-8 text-center font-heading">{title}</h2>
                    <Accordion type="single" collapsible className="space-y-4">
                        {items.map((item, index) => (
                            <AccordionItem key={index} value={String(index)} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                                <AccordionTrigger className="flex items-center justify-between gap-3 p-5 font-heading text-sm font-bold text-brand-900 transition-colors hover:bg-gold-50/50 focus-visible:outline-offset-[-3px] motion-reduce:transition-none">
                                    {item.question}
                                    <Plus aria-hidden="true" className="size-4 shrink-0 text-gold-700 transition-transform duration-300 group-data-[state=open]:rotate-45 motion-reduce:transition-none" />
                                </AccordionTrigger>
                                <AccordionContent className="px-5 pb-5 font-body text-sm leading-relaxed text-brand-900">{item.answer}</AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                </RevealOnScroll>
            </div>
        </section>
    );
}
