"use client";

import { useState } from "react";
import { ArrowRight, ChartNoAxesColumnIncreasing, Check, Coins, FileText, Target } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";

const services = [
    { key: 1, href: "/tax-planning", tabIcon: Coins, serviceIcon: FileText },
    { key: 2, href: "/strategic-bookkeeping", tabIcon: ChartNoAxesColumnIncreasing, serviceIcon: ChartNoAxesColumnIncreasing },
    { key: 3, href: "/fractional-cfo", tabIcon: Target, serviceIcon: Target },
] as const;

export function HomeOutcomeTabs(): React.JSX.Element {
    const t = useTranslations("ConsumerHome.outcomes");
    const [selected, setSelected] = useState("1");

    return (
        <Tabs value={selected} onValueChange={setSelected} className="mt-6 lg:mt-8">
            <TabsList aria-labelledby="outcomes-heading" className="grid max-w-[64rem] grid-cols-3 gap-2 sm:gap-3">
                {services.map(({ key, tabIcon: Icon }) => (
                    <TabsTrigger
                        key={key}
                        value={String(key)}
                        id={`home-outcome-tab-${key}`}
                        aria-controls={`home-outcome-panel-${key}`}
                        className="relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-[#e4e0d8] bg-white/40 px-2 py-3 text-center font-heading text-sm font-semibold text-brand-500 hover:bg-[#f5f1e8] motion-safe:transition-colors focus-visible:outline-gold-700 data-[state=active]:border-brand-500 data-[state=active]:bg-brand-500 data-[state=active]:text-white data-[state=active]:after:absolute data-[state=active]:after:-bottom-1 data-[state=active]:after:h-1 data-[state=active]:after:w-1/3 data-[state=active]:after:rounded-full data-[state=active]:after:bg-[#c49b45] data-[state=active]:hover:bg-brand-500 sm:min-h-20 sm:flex-row sm:gap-4 sm:px-6 sm:text-xl lg:text-2xl"
                    >
                        <Icon className="size-6 shrink-0 text-[#65725f] group-data-[state=active]:text-gold-300 sm:size-7" strokeWidth={1.6} aria-hidden="true" />
                        <span>{t(`items.${key}.tabLabel`)}</span>
                    </TabsTrigger>
                ))}
            </TabsList>

            <div data-outcome-panels className="@container relative isolate mt-6 overflow-hidden rounded-xl border border-[#e4e0d8] bg-white/65">
                <div className="pointer-events-none absolute inset-0 -z-10 hidden overflow-hidden @min-[56rem]:block" aria-hidden="true">
                    <div className="absolute top-10 -right-[22rem] size-[34rem] rounded-full bg-[#f7f3eb]" />
                    <div className="absolute -right-[20rem] -bottom-[20rem] size-[36rem] rounded-full bg-[radial-gradient(ellipse_at_35%_25%,#31584b,#173d32_75%)]" />
                    <div className="absolute top-28 -right-[23rem] size-[29rem] rounded-full border border-[#b99443]" />
                </div>
                <div className="grid">
                    {services.map(({ key, href, serviceIcon: Icon }) => (
                        <TabsContent
                            key={key}
                            value={String(key)}
                            forceMount
                            id={`home-outcome-panel-${key}`}
                            aria-labelledby={`home-outcome-tab-${key}`}
                            aria-hidden={selected !== String(key) || undefined}
                            inert={selected !== String(key)}
                            tabIndex={selected === String(key) ? 0 : -1}
                            className="relative grid min-w-0 items-start gap-4 p-6 [grid-area:1/1] focus-visible:outline focus-visible:outline-offset-[-4px] focus-visible:outline-gold-700 data-[state=inactive]:pointer-events-none data-[state=inactive]:invisible sm:p-8 @min-[56rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.85fr)] @min-[56rem]:items-stretch @min-[56rem]:gap-0 @min-[56rem]:p-10"
                        >
                            <div className="flex min-w-0 flex-col border-b border-[#e6e1d8] pb-4 @min-[56rem]:justify-center @min-[56rem]:border-r @min-[56rem]:border-b-0 @min-[56rem]:pr-10 @min-[56rem]:pb-0">
                                <h3 className="max-w-[18ch] font-heading text-[2rem] font-semibold leading-[1.15] tracking-[-0.025em] text-balance text-brand-500 lg:text-[2.5rem]">{t(`items.${key}.title`)}</h3>
                                <p className="mt-4 max-w-[30ch] font-body text-lg leading-[1.5] text-[#596d77] lg:text-xl">{t(`items.${key}.description`)}</p>
                            </div>

                            <div className="min-w-0 @min-[56rem]:pl-10 @min-[56rem]:pr-24 @min-[76rem]:pr-32">
                                <p className="font-body text-xs font-semibold uppercase tracking-[0.18em] text-[#806325] sm:text-sm">{t("serviceLabel")}</p>
                                <div className="mt-4 flex items-start gap-4">
                                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#faf4e8] text-[#8a6b30] sm:size-20" aria-hidden="true"><Icon className="size-8 sm:size-10" strokeWidth={1.5} /></span>
                                    <div className="min-w-0">
                                        <h4 className="font-heading text-2xl font-semibold leading-[1.2] tracking-[-0.015em] text-brand-500 sm:text-[1.75rem] lg:text-[2rem]">{t(`items.${key}.service`)}</h4>
                                        <p className="mt-2 max-w-[45ch] font-body text-base leading-[1.5] text-[#596d77] sm:text-lg">{t(`items.${key}.serviceDescription`)}</p>
                                    </div>
                                </div>
                                <ul className="mt-5 space-y-2 @min-[56rem]:ml-24">
                                    {([1, 2, 3, 4] as const).map((feature) => (
                                        <li key={feature} className="flex items-start gap-3 font-body text-base leading-[1.5] text-[#596d77] sm:text-lg">
                                            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#b99443] text-white" aria-hidden="true"><Check className="size-3.5" strokeWidth={2.5} /></span>
                                            <span>{t(`items.${key}.features.${feature}`)}</span>
                                        </li>
                                    ))}
                                </ul>
                                <Button asChild className="mt-6 min-h-14 w-full gap-3 rounded-[8px] border-0 bg-brand-500 px-6 py-3 text-lg font-semibold shadow-none hover:bg-brand-600 hover:text-white focus-visible:outline-gold-700 sm:w-fit @min-[56rem]:ml-24">
                                    <Link data-outcome-primary href={href}>
                                        <span className="min-w-0">{t(`items.${key}.link`)}</span><ArrowRight className="size-5 shrink-0" aria-hidden="true" />
                                    </Link>
                                </Button>
                            </div>
                        </TabsContent>
                    ))}
                </div>
            </div>
        </Tabs>
    );
}
