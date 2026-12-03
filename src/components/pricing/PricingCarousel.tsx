"use client";

import { useState } from "react";
import { CreditCard, FileText } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";

interface PricingCarouselProps {
    advisoryView: React.ReactNode;
    taxPrepView: React.ReactNode;
    hideTaxPrep?: boolean;
    locale?: string;
}

export function PricingCarousel({ advisoryView, taxPrepView, hideTaxPrep = false, locale = "en" }: PricingCarouselProps) {
    const tabs = [
        { id: "advisory", label: locale === "es" ? "Todos los servicios" : "All offers", icon: CreditCard },
        { id: "taxprep", label: locale === "es" ? "Declaraciones" : "Tax returns", icon: FileText },
    ] as const;
    const [activeTab, setActiveTab] = useState("advisory");

    if (hideTaxPrep) return <div className="w-full">{advisoryView}</div>;

    return (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <div className="mb-8 flex justify-center">
                <TabsList className="grid w-full max-w-md grid-cols-2 gap-1 rounded-xl border border-brand-100 bg-brand-50 p-1 shadow-sm" aria-label={locale === "es" ? "Categorías de precios" : "Pricing categories"}>
                    {tabs.map(({ id, label, icon: Icon }) => (
                        <TabsTrigger
                            key={id}
                            value={id}
                            className="flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold text-brand-900 hover:bg-white/50 motion-safe:transition-colors data-[state=active]:bg-brand-900 data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:hover:bg-brand-900"
                        >
                            <Icon className="size-4 shrink-0 text-brand-900/40 group-data-[state=active]:text-gold-500" aria-hidden="true" />
                            {label}
                        </TabsTrigger>
                    ))}
                </TabsList>
            </div>
            <TabsContent value="advisory">{advisoryView}</TabsContent>
            <TabsContent value="taxprep">{taxPrepView}</TabsContent>
        </Tabs>
    );
}
