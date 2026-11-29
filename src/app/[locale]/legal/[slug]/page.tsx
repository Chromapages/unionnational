import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { sanityFetch } from "@/sanity/lib/live";
import { LEGAL_PAGE_QUERY } from "@/sanity/lib/queries";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { RevealOnScroll } from "@/components/ui/RevealOnScroll";
import { client } from "@/sanity/lib/client";
import { LegalContentClient } from "@/components/legal/LegalContentClient";
import { PRIVACY_POLICY_DATA } from "@/data/privacy-policy-content";
import { PRIVACY_POLICY_DATA_ES } from "@/data/privacy-policy-content.es";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import type { Metadata } from "next";

const LEGAL_SLUGS_QUERY = `*[_type == "legalPage" && isPublished == true && defined(slug.current)]{ "slug": slug.current }`;

export async function generateStaticParams() {
    const pages = await client.fetch<Array<{ slug: string }>>(LEGAL_SLUGS_QUERY).catch(() => []);
    const locales = ["en", "es"];

    // Add default privacy-policy to static params if not already there
    const slugs = pages.map((page) => page.slug);
    if (!slugs.includes("privacy-policy")) slugs.push("privacy-policy");

    return slugs.flatMap((slug: string) =>
        locales.map((locale) => ({
            locale,
            slug,
        }))
    );
}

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

            <main id="main-content" className="pt-20 pb-24 flex-grow">
                <div className="max-w-6xl mx-auto px-6">
                    <RevealOnScroll>
                        <header className="mb-16 border-b border-slate-200 pb-12 max-w-3xl">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em] mb-8 font-sans">
                                {t("badge")}
                            </div>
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
