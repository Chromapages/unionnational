"use client";

import { Plus, Minus } from "lucide-react";
import { useTranslations } from "next-intl";
import { RevealOnScroll } from "@/components/ui/RevealOnScroll";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/Accordion";
import { Badge } from "@/components/ui/Badge";

const faqs = [
    {
        q: "Is this book only for large construction companies?",
        a: "Not at all. The blueprint works for any construction or trade business doing $250K–$20M in revenue. The systems scale up — but they're designed to start working immediately regardless of your current size.",
    },
    {
        q: "How is this different from other business books?",
        a: "Most business books are written for generic industries. This book is written specifically for construction — the job costing, the crew dynamics, the cash flow timing, the seasonal swings. Every example, every system, every recommendation is built around how construction businesses actually operate.",
    },
    {
        q: "Is this the same as working with Jason directly?",
        a: "The book gives you the complete framework Jason uses with his private clients — at a fraction of the cost. Many business owners use the book as a starting point and then engage Jason's firm for implementation support once they understand the strategy.",
    },
    {
        q: "What if I don't have time to read it?",
        a: "The book is designed to be read in one Saturday morning — about 3 hours. The implementation checklists at the end of each chapter take 15 minutes each to apply. Most contractors start with Chapter 2 (Pricing) because it gives them an immediate win on their next bid.",
    },
    {
        q: "I'm not a 'numbers person' — is this too technical?",
        a: "Every formula in the book comes with a step-by-step example from a real contractor. If you can read a job estimate, you can follow this book. The systems are designed to be implemented without a CPA or CFO — just you, the book, and your numbers.",
    },
];

export function BlueprintFAQ({ checkoutEnabled }: { checkoutEnabled: boolean }) {
    const t = useTranslations("ConstructionBlueprint");
    const questions = [{ q: t("offerShippingQuestion"), a: t(checkoutEnabled ? "offerFulfillment" : "offerShippingAnswer") }, ...faqs];

    return (
        <RevealOnScroll>
            <section className="py-20 lg:py-24 bg-surface">
                <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-12 lg:mb-16">
                        <Badge className="mb-6 px-4 py-2 font-bold uppercase tracking-wider">
                            Got Questions?
                        </Badge>
                        <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black font-heading text-brand-900 tracking-tight leading-[1.05] uppercase">
                            Frequently Asked Questions
                        </h2>
                    </div>

                    <Accordion type="single" collapsible className="space-y-4">
                        {questions.map((faq, index) => (
                            <RevealOnScroll key={index} delay={index * 60}>
                                <AccordionItem value={String(index)} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                    <AccordionTrigger className="flex items-center justify-between gap-4 p-6 transition-colors hover:bg-slate-50 focus-visible:outline-offset-[-3px] motion-reduce:transition-none">
                                        <span className="font-heading font-bold text-brand-900">{faq.q}</span>
                                        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors group-data-[state=open]:bg-brand-900 group-data-[state=open]:text-white motion-reduce:transition-none">
                                            <Plus size={14} className="group-data-[state=open]:hidden" />
                                            <Minus size={14} className="hidden group-data-[state=open]:block" />
                                        </span>
                                    </AccordionTrigger>
                                    <AccordionContent className="border-l-2 border-brand-900/20 px-6 pb-6 text-sm leading-relaxed text-slate-600">{faq.a}</AccordionContent>
                                </AccordionItem>
                            </RevealOnScroll>
                        ))}
                    </Accordion>
                </div>
            </section>
        </RevealOnScroll>
    );
}
