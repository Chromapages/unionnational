"use client";

import { Plus, Minus } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/Accordion";

interface FAQItem {
    question: string;
    answer: string;
}

interface ServiceFAQProps {
    items: FAQItem[];
}

export function ServiceFAQ({ items }: ServiceFAQProps) {
    if (!items || items.length === 0) return null;

    return (
        <Accordion type="single" collapsible defaultValue="0" className="space-y-4">
            {items.map((item, index) => (
                <AccordionItem key={index} value={String(index)} className="overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-zinc-300 data-[state=open]:border-brand-200 data-[state=open]:bg-brand-50/30 motion-reduce:transition-none">
                    <AccordionTrigger className="flex items-center justify-between p-6 focus-visible:-outline-offset-4 focus-visible:outline-brand-900">
                        <span className="pr-8 text-lg font-medium text-zinc-700 group-data-[state=open]:text-brand-900">{item.question}</span>
                        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition-colors group-hover:bg-zinc-200 group-data-[state=open]:bg-brand-900 group-data-[state=open]:text-white motion-reduce:transition-none">
                            <Plus className="size-4 group-data-[state=open]:hidden" />
                            <Minus className="hidden size-4 group-data-[state=open]:block" />
                        </span>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6 leading-relaxed text-zinc-600">{item.answer}</AccordionContent>
                </AccordionItem>
            ))}
        </Accordion>
    );
}
