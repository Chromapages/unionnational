import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { sanityFetch } from "@/sanity/lib/live";
import { BLOG_POST_QUERY } from "@/sanity/lib/queries/blog-queries";
import { BlogContent } from "@/components/blog/BlogContent";
import { MetaReviewedPage } from "@/components/seo/MetaReviewedPage";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { articleAlternates } from "@/lib/seo/localizedAlternates";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
    const { locale, slug } = await params;
    const { data: post } = await sanityFetch({ query: BLOG_POST_QUERY, params: { slug, locale }, perspective: "published" });
    if (!post) notFound();

    const availableLocales = [
        ...(post.hasEnglishContent ? ["en"] : []),
        ...(post.hasSpanishTranslation ? ["es"] : []),
    ];
    const hideFromSearch = post.seo?.noIndex === true || !availableLocales.includes(locale);
    const { title } = post;
    const description = post.excerpt ?? undefined;

    return {
        title: `${title} | Union National Tax`,
        description,
        ...(hideFromSearch ? { robots: { index: false, follow: false } } : {}),
        alternates: articleAlternates(locale, `/blog/${slug}`, availableLocales),
        openGraph: { type: "article", title, description },
        twitter: { card: "summary", title, description },
    };
}

export default async function BlogPostPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
    const { locale, slug } = await params;
    const [t, { data: post }] = await Promise.all([
        getTranslations({ locale, namespace: "Blog" }),
        sanityFetch({ query: BLOG_POST_QUERY, params: { slug, locale }, perspective: "published" }),
    ]);
    if (!post) notFound();

    const contentLocale = locale === "es" && post.hasSpanishTranslation ? "es" : "en";
    const hasLocalizedContent = locale === "es" ? post.hasSpanishTranslation : post.hasEnglishContent;

    const body = (
        <div className="min-h-dvh bg-white flex flex-col font-sans text-brand-900 antialiased selection:bg-gold-500 selection:text-white">
            <HeaderWrapper />

            <main id="main-content" tabIndex={-1} className="flex-1">
                <header className="bg-brand-900 px-4 py-8 text-white sm:px-6 sm:py-12">
                    <div className="mx-auto max-w-prose">
                        <Link
                            href="/blog"
                            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gold-400 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-300"
                        >
                            <ArrowLeft size={16} aria-hidden="true" /> {t("backToBlog")}
                        </Link>
                        <h1 lang={contentLocale} className="mt-3 wrap-anywhere font-heading text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
                            {post.title}
                        </h1>
                    </div>
                </header>

                <article lang={contentLocale} className="px-4 py-8 sm:px-6 sm:py-12">
                    <div className="mx-auto max-w-prose">
                        <BlogContent value={post.body} />
                    </div>
                </article>
            </main>

            <Footer />
        </div>
    );

    return (
        <MetaReviewedPage pathname={`/${locale}/blog/${slug}`} content={post} excluded={!hasLocalizedContent || post.seo?.noIndex === true}>
            {body}
        </MetaReviewedPage>
    );
}
