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
import { cache } from "react";

const pageSize = 9;

type BlogPageProps = {
    params: Promise<{ locale: string }>;
    searchParams: Promise<{ page?: string | string[] }>;
};

const getPosts = cache(async (locale: string) => {
    const { data } = await sanityFetch({ query: BLOG_POSTS_QUERY, params: { locale }, perspective: "published" });
    return data;
});

function readPage(value: string | string[] | undefined) {
    return typeof value === "string" && /^[1-9]\d*$/.test(value) ? Number(value) : 1;
}

function resolvePage(requestedPage: number, postCount: number) {
    return requestedPage <= Math.ceil(postCount / pageSize) ? requestedPage : 1;
}

export async function generateMetadata({ params, searchParams }: BlogPageProps): Promise<Metadata> {
    const [{ locale }, { page }] = await Promise.all([params, searchParams]);
    const requestedPage = readPage(page);
    const [t, posts] = await Promise.all([
        getTranslations({ locale, namespace: "Blog" }),
        requestedPage > 1 ? getPosts(locale) : [],
    ]);
    const currentPage = resolvePage(requestedPage, posts?.length ?? 0);
    const pageLabel = locale === "es" ? "Página" : "Page";
    const suffix = currentPage > 1 ? ` | ${pageLabel} ${currentPage}` : "";
    return {
        title: `${t("metaTitle")}${suffix} | Union National Tax`,
        description: t("metaDescription"),
        alternates: localizedAlternates(locale, currentPage === 1 ? "/blog" : `/blog?page=${currentPage}`),
    };
}

export default async function BlogIndexPage({ params, searchParams }: BlogPageProps) {
    const [{ locale }, { page }] = await Promise.all([params, searchParams]);
    const [t, postResults] = await Promise.all([
        getTranslations({ locale, namespace: "Blog" }),
        getPosts(locale),
    ]);
    const posts = postResults ?? [];

    const insightsTitle = t("insightsTitle");
    const accentBreak = insightsTitle.lastIndexOf(" ");
    const insightsLead = accentBreak > 0 ? insightsTitle.slice(0, accentBreak) : insightsTitle;
    const insightsAccent = accentBreak > 0 ? insightsTitle.slice(accentBreak + 1) : "";

    const body = (
        <div className="min-h-dvh bg-surface flex flex-col font-sans text-brand-900 antialiased selection:bg-gold-500 selection:text-white overflow-x-hidden">
            <HeaderWrapper />

            <main id="main-content" tabIndex={-1} className="flex-1">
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

                <BlogList initialPosts={posts} currentPage={resolvePage(readPage(page), posts.length)} pageSize={pageSize} />
            </main>

            <Footer />
        </div>
    );

    // The archive only uses the canonical image request; the search UI must never load the SDK.
    return (
        <MetaReviewedPage pathname={`/${locale}/blog`} content={{ insightsTitle, insightsSubtitle: t("insightsSubtitle"), posts }} excluded={!postResults}>
            {body}
        </MetaReviewedPage>
    );
}
