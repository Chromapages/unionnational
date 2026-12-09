"use client";

import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { MultiStepContactForm } from "./MultiStepContactForm";
import { CookieConsentBanner } from "@/components/privacy/CookieConsentBanner";

interface ContactHeroProps {
    calendarUrl?: string | null;
    faqQuestions?: string[];
    officeAlternative: { description: string; phoneLabel: string; phone: string; phoneHref: string; emailLabel: string; email: string; callLabel: string };
}

export function ContactHero({
    calendarUrl,
    faqQuestions = [],
    officeAlternative,
}: ContactHeroProps) {
    const t = useTranslations("ContactPage.Hero");

    return (
        <>
        <CookieConsentBanner placement="contact-inline" />
        <section className="relative overflow-clip bg-brand-950 text-white">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_10%,rgba(212,175,55,0.14),transparent_34%),linear-gradient(135deg,#071d1b_0%,#0d2e2b_58%,#123b36_100%)]" />
            <div className="pointer-events-none absolute inset-0 opacity-20 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:40px_40px]" />

            <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14 lg:px-8 lg:py-16">
                <div className="min-w-0 self-start lg:sticky lg:top-24">
                    <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-gold-400">
                        {t("eyebrow")}
                    </p>
                    <h1 data-contact-intro tabIndex={-1} className="max-w-2xl break-words font-heading text-[2rem] font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.5rem]">
                        {t("consultationTitle")}
                    </h1>
                    <p className="mt-5 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">
                        {t("consultationSubtitle")}
                    </p>
                    <div className="mt-5 max-w-xl text-sm leading-6 text-slate-200">
                        <p>{officeAlternative.description}</p>
                        <div className="mt-1 flex flex-wrap gap-x-5">
                            <a href={officeAlternative.phoneHref} data-meta-office-link="phone" className="inline-flex min-h-11 min-w-0 items-center rounded-sm font-semibold text-gold-300 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300">{officeAlternative.phoneLabel}: {officeAlternative.phone}</a>
                            <a href={`mailto:${officeAlternative.email}`} data-meta-office-link="email" className="inline-flex min-h-11 min-w-0 items-center rounded-sm font-semibold text-gold-300 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300"><span className="[overflow-wrap:anywhere]">{officeAlternative.emailLabel}: {officeAlternative.email}</span></a>
                        </div>
                    </div>

                    {faqQuestions.length > 0 && (
                        <div className="mt-6 hidden rounded-2xl border border-white/10 p-4 lg:block">
                            <p className="text-xs font-bold uppercase tracking-widest text-gold-400">{t("faqTeaser")}</p>
                            <ul className="mt-3 space-y-2 text-sm text-slate-300">
                                {faqQuestions.slice(0, 2).map((question) => (
                                    <li key={question} className="flex gap-2">
                                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" aria-hidden="true" />
                                        <span>{question}</span>
                                    </li>
                                ))}
                            </ul>
                            <a href="#contact-faq" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-gold-400 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-400">
                                {t("viewFaq")}
                            </a>
                        </div>
                    )}
                </div>

                <div id="consultation-form" className="min-w-0 scroll-mt-[calc(var(--header-height,80px)+1rem)]">
                    <MultiStepContactForm calendarUrl={calendarUrl} officePhone={{ label: officeAlternative.callLabel, href: officeAlternative.phoneHref }} />
                </div>
            </div>
        </section>
        </>
    );
}
