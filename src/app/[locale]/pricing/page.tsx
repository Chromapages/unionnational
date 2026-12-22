import type { Metadata } from "next";
import Link from "next/link";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { PricingSection } from "@/components/pricing/PricingSection";
import { AdvisoryPricingCards } from "@/components/pricing/AdvisoryPricingCards";
import { PricingDraftNotice } from "@/components/pricing/PricingDraftNotice";
import { MetaReviewedPage } from "@/components/seo/MetaReviewedPage";
import { getPricingContent } from "@/lib/pricing/data";
import { localePricingHref } from "@/lib/pricing/offers";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { urlFor } from "@/sanity/lib/image";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/Accordion";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const { page, preview } = await getPricingContent(locale);
    const title = page?.seo?.metaTitle || (locale === "es" ? "Precios | Union National Tax" : "Pricing | Union National Tax");
    const description = page?.seo?.metaDescription || page?.hero?.description || (locale === "es"
        ? "Consulta los precios y el alcance de nuestros servicios."
        : "Explore service pricing and scope.");
    const image = page?.seo?.openGraphImage?.asset
        ? urlFor(page.seo.openGraphImage).width(1200).height(630).url()
        : undefined;
    return {
        title,
        description,
        keywords: page?.seo?.keywords,
        robots: preview || page?.seo?.noIndex ? { index: false, follow: false } : undefined,
        alternates: localizedAlternates(locale, "/pricing"),
        openGraph: { title, description, images: image ? [{ url: image, width: 1200, height: 630 }] : undefined },
    };
}

export default async function PricingPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const { page, tiers, preview } = await getPricingContent(locale);
    const faqItems = (page?.faq?.items || []).filter(item => item.question?.trim() && item.answer?.trim());
    const closing = page?.closing;
    const [promise, ...factors] = closing?.description?.split("\n").filter(Boolean) || [];

    const body = (
        <div className="min-h-screen bg-surface flex flex-col font-sans text-brand-900 antialiased selection:bg-gold-500 selection:text-white">
            <HeaderWrapper />
            <main id="main-content" tabIndex={-1} className="flex-1">
                {preview && <PricingDraftNotice locale={locale} />}
                <section className="max-w-7xl mx-auto px-6 pt-12 md:pt-16">
                    <h1 className="max-w-4xl text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.1] font-heading">
                        {page?.hero?.heading || (locale === "es" ? "Precios de servicios" : "Service pricing")}
                    </h1>
                    <p className="mt-6 max-w-2xl text-lg leading-relaxed">
                        {page?.hero?.description || (locale === "es"
                            ? "Contáctanos para revisar el alcance y solicitar una cotización."
                            : "Contact us to review scope and request a quote.")}
                    </p>
                </section>

                {tiers.length ? (
                    <section className="mx-auto max-w-7xl px-6 pt-10">
                        <AdvisoryPricingCards tiers={tiers} locale={locale} />
                        {promise && <p className="mt-8 rounded-xl bg-brand-900 px-6 py-5 text-center text-lg font-semibold text-white">{promise}</p>}
                    </section>
                ) : <PricingSection tiers={tiers} locale={locale} />}

                {!!faqItems.length && (
                    <section className="mx-auto max-w-4xl px-6 py-12 md:py-16">
                        <h2 className="mb-8 text-3xl font-bold font-heading">
                            {page?.faq?.heading || (locale === "es" ? "Preguntas frecuentes" : "Frequently asked questions")}
                        </h2>
                        <Accordion type="multiple" className="divide-y divide-brand-100">
                            {faqItems.map((item, index) => (
                                <AccordionItem key={index} value={String(index)} className="py-5">
                                    <AccordionTrigger className="flex items-center justify-between gap-4 text-lg font-semibold focus-visible:outline-offset-4">
                                        <span>{item.question}</span>
                                        <ChevronDown aria-hidden="true" className="size-5 shrink-0 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
                                    </AccordionTrigger>
                                    <AccordionContent forceMount className="mt-3 whitespace-pre-line leading-relaxed text-brand-700"><p>{item.answer}</p></AccordionContent>
                                </AccordionItem>
                            ))}
                        </Accordion>
                        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
                            "@context": "https://schema.org",
                            "@type": "FAQPage",
                            mainEntity: faqItems.map(item => ({
                                "@type": "Question",
                                name: item.question,
                                acceptedAnswer: { "@type": "Answer", text: item.answer },
                            })),
                        }).replace(/</g, "\\u003c") }} />
                    </section>
                )}

                {closing?.heading && (
                    <section className="mx-auto w-full max-w-7xl px-6 py-10">
                        <div className="border-t border-brand-100 pt-10">
                            <h2 className="max-w-3xl text-3xl font-bold font-heading">{closing.heading}</h2>
                            {factors.length > 0 && (
                                <ul className="mt-5 grid list-disc gap-3 pl-5 text-lg marker:text-brand-700 sm:grid-cols-2 lg:grid-cols-4">
                                    {factors.map(factor => <li key={factor}>{factor}</li>)}
                                </ul>
                            )}
                            <Button asChild unstyled><Link href={localePricingHref(closing.href, locale)} className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-900 px-6 py-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700">
                                {closing.label || (locale === "es" ? "Consultar" : "Inquire")}
                            </Link></Button>
                        </div>
                    </section>
                )}
            </main>
            <Footer />
        </div>
    );

    return (
        <MetaReviewedPage pathname={`/${locale}/pricing`} content={{ page, tiers }} excluded={preview || !page || Boolean(page.seo?.noIndex)}>
            {body}
        </MetaReviewedPage>
    );
}
