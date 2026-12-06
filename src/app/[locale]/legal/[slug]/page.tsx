import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { sanityFetch } from "@/sanity/lib/live";
import { LEGAL_PAGE_QUERY } from "@/sanity/lib/queries";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { RevealOnScroll } from "@/components/ui/RevealOnScroll";
import { Badge } from "@/components/ui/Badge";
import { LegalContentClient } from "@/components/legal/LegalContentClient";
import { PRIVACY_POLICY_DATA } from "@/data/privacy-policy-content";
import { PRIVACY_POLICY_DATA_ES } from "@/data/privacy-policy-content.es";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import type { Metadata } from "next";

async function getLegalPage(slug: string, locale: string) {
    const fallback = locale === "es" ? PRIVACY_POLICY_DATA_ES : PRIVACY_POLICY_DATA;
    try {
        const { data } = await sanityFetch({
            query: LEGAL_PAGE_QUERY,
            params: { slug, locale },
        });
        return data || (slug === "privacy-policy" ? fallback : null);
    } catch (error) {
        if (slug === "privacy-policy") return fallback;
        throw error;
    }
}

export async function generateMetadata(props: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
    const { slug, locale } = await props.params;
    const page = await getLegalPage(slug, locale);
    const t = await getTranslations({ locale, namespace: "LegalPage" });

    if (!page) return { title: t("notFound") };

    return {
        title: `${page.title} | Union National Tax`,
        description: t("metaDescription", { title: page.title }),
        alternates: localizedAlternates(locale, `/legal/${slug}`),
        ...(page.seo?.noIndex ? { robots: { index: false, follow: false } } : {}),
    };
}

export default async function LegalPage(props: { params: Promise<{ locale: string; slug: string }> }) {
    const { slug, locale } = await props.params;
    const page = await getLegalPage(slug, locale);
    const t = await getTranslations({ locale, namespace: "LegalPage" });

    if (!page) {
        notFound();
    }

    return (
        <div className="min-h-screen bg-surface flex flex-col font-sans text-brand-900 antialiased overflow-x-hidden">
            <HeaderWrapper />

            <main id="main-content" tabIndex={-1} className="pt-20 pb-24 flex-grow">
                <div className="max-w-6xl mx-auto px-6">
                    <RevealOnScroll>
                        <header className="mb-16 border-b border-slate-200 pb-12 max-w-3xl">
                            <Badge variant="outline" className="mb-8 px-3 py-1 font-sans font-bold uppercase tracking-wider">
                                {t("badge")}
                            </Badge>
                            <h1 className="text-4xl sm:text-5xl font-bold text-brand-900 tracking-tight mb-6 font-heading leading-[1.1]">
                                {page.title}
                            </h1>
                            {page.lastUpdated && (
                                <div className="flex items-center gap-4 text-sm text-brand-900/50 font-sans">
                                    <span className="w-8 h-px bg-slate-200" />
                                    <span>{t("updated", { date: new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(page.lastUpdated)) })}</span>
                                </div>
                            )}
                        </header>

                        <LegalContentClient body={page.body} title={page.title} />
                    </RevealOnScroll>
                </div>
            </main>

            <Footer />
        </div>
    );
}
