import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { RevealOnScroll } from "@/components/ui/RevealOnScroll";
import { BlogList } from "@/components/blog/BlogList";
import { MetaReviewedPage } from "@/components/seo/MetaReviewedPage";
import { sanityFetch } from "@/sanity/lib/live";
import { BLOG_POSTS_QUERY } from "@/sanity/lib/queries/blog-queries";
import { Tag } from "lucide-react";
import type { Metadata } from "next";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "Blog" });
    return {
        title: `${t("metaTitle")} | Union National Tax`,
        description: t("metaDescription"),
        alternates: localizedAlternates(locale, "/blog"),
    };
}

export default async function BlogIndexPage(props: { params: Promise<{ locale: string }> }) {
    const { locale } = await props.params;
    const [t, { data: posts }] = await Promise.all([
        getTranslations({ locale, namespace: "Blog" }),
        sanityFetch({ query: BLOG_POSTS_QUERY, params: { locale }, perspective: "published" }),
    ]);

    const insightsTitle = t("insightsTitle");
    const accentBreak = insightsTitle.lastIndexOf(" ");
    const insightsLead = accentBreak > 0 ? insightsTitle.slice(0, accentBreak) : insightsTitle;
    const insightsAccent = accentBreak > 0 ? insightsTitle.slice(accentBreak + 1) : "";

    const body = (
        <div className="min-h-dvh bg-surface flex flex-col font-sans text-brand-900 antialiased selection:bg-gold-500 selection:text-white overflow-x-hidden">
            <HeaderWrapper />

            <main id="main-content" className="flex-1">
                {/* Hero Section */}
                <section className="bg-brand-900 px-6 py-12 md:py-20 relative overflow-hidden">
                    {/* Background Visuals */}
                    <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-gold-500/5 rounded-full blur-[140px] -translate-y-1/2 translate-x-1/4 animate-pulse-slow" />
                    <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-brand-500/20 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/4" />
                    
                    <div className="max-w-7xl mx-auto relative z-10">
                        <div className="max-w-4xl mx-auto text-center">
                            <RevealOnScroll>
                                <div className="inline-flex items-center gap-2 px-4 py-2 bg-gold-500/10 border border-gold-500/20 rounded-full mb-8">
                                    <Tag size={14} className="text-gold-500" aria-hidden="true" />
                                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-500">
                                        {t("journalBadge")}
                                    </span>
                                </div>
                                <h1 className="mb-5 wrap-anywhere font-heading text-4xl font-bold leading-tight tracking-tight text-white sm:text-6xl lg:text-7xl">
                                    {insightsLead}{" "}<span className="text-gold-500">{insightsAccent}</span>
                                </h1>
                                <p className="text-xl text-slate-300 max-w-2xl mx-auto leading-relaxed font-sans font-light">
                                    {t("insightsSubtitle")}
                                </p>
                            </RevealOnScroll>
                        </div>
                    </div>
                </section>

                <BlogList initialPosts={posts ?? []} />
            </main>

            <Footer />
        </div>
    );

    // A populated archive renders a free-text search field and was not reviewed.
    return (
        <MetaReviewedPage pathname={`/${locale}/blog`} content={posts} excluded={!posts || posts.length > 0}>
            {body}
        </MetaReviewedPage>
    );
}
