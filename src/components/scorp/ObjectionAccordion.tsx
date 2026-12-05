// src/components/SCorp/ObjectionAccordion.tsx
import { ChevronDown } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/Accordion";

interface ObjectionAccordionProps {
    items: { question: string; answer: string }[];
}

export function ObjectionAccordion({ items }: ObjectionAccordionProps) {
    return (
        <Accordion type="multiple" className="space-y-4">
            {items.map((item) => (
                <AccordionItem key={item.question} value={item.question} className="rounded-[1.5rem] border border-slate-200 bg-white p-6 shadow-[0_16px_50px_rgba(15,23,42,0.05)] transition-all data-[state=open]:border-gold-500/25 data-[state=open]:shadow-[0_22px_70px_rgba(212,175,55,0.10)] motion-reduce:transition-none">
                    <AccordionTrigger className="flex items-center justify-between gap-6 font-heading text-lg font-bold text-brand-950">
                        {item.question}
                        <ChevronDown className="size-5 shrink-0 text-gold-700 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                    </AccordionTrigger>
                    <AccordionContent forceMount className="mt-4 font-light leading-relaxed text-slate-600"><p>{item.answer}</p></AccordionContent>
                </AccordionItem>
            ))}
        </Accordion>
    );
}
