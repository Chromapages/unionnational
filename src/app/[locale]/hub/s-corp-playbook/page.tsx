import { PLAYBOOK_QUERY } from "@/sanity/lib/queries";
import { sanityFetch } from "@/sanity/lib/live";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { PlaybookNav } from "@/components/hub/PlaybookNav";
import { GatedPdfButton } from "@/components/hub/GatedContentBox";
import Image from "next/image";
import { urlFor } from "@/sanity/lib/image";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { BookOpen, ArrowRight, MessageCircle } from "lucide-react";
import { extractString } from "@/lib/utils";
import { Playbook } from "@/types/sanity";
import Link from "next/link";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { Badge } from "@/components/ui/Badge";
import type { PlaybookData } from "../playbooks/[slug]/playbook-data";

export const revalidate = 60;

interface PageProps {
    params: Promise<{ locale: string; slug?: string }>;
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
    const { locale } = await props.params;
    const { data: playbook } = await sanityFetch({
        query: PLAYBOOK_QUERY,
        params: { slug: "s-corp-playbook", locale },
    });

    const typedPlaybook = playbook as PlaybookData | null;

    if (!typedPlaybook) {
        return { title: "Playbook Not Found | Union National Tax", robots: { index: false, follow: false } };
    }

    return {
        title: `${extractString(typedPlaybook.title, locale)} | Authority Hub`,
        description: extractString(typedPlaybook.description, locale),
        alternates: localizedAlternates(locale, "/hub/s-corp-playbook"),
        ...(typedPlaybook.seo?.noIndex ? { robots: { index: false, follow: false } } : {}),
    };
}

export default async function PlaybookPage(props: PageProps) {
    const { locale } = await props.params;

    const [{ data: playbook }] = await Promise.all([
        sanityFetch({ query: PLAYBOOK_QUERY, params: { slug: "s-corp-playbook", locale } }),
    ]);

    const typedPlaybook = playbook as Playbook | null;

    if (!typedPlaybook) {
        notFound();
    }

    const chapters = (typedPlaybook.chapters || []).map((c: any) => ({
        ...c,
        slug: typeof c.slug === 'string' ? c.slug : c.slug.current
    }));

    return (
        <main id="main-content" tabIndex={-1} className="bg-surface min-h-screen">
            <HeaderWrapper />

            <section className="relative overflow-hidden bg-forest-gradient pt-32 pb-16 text-white">
                <div className="absolute inset-0">
                    <div className="absolute -top-32 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-brand-500/20 blur-[140px]" />
                </div>

                <div className="relative z-10 mx-auto max-w-7xl px-6">
                    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
                        <div className="space-y-6">
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.3em] text-gold-100">
                                <BookOpen className="h-3.5 w-3.5" />
                                Playbook
                            </div>
                            <h1 className="text-4xl font-bold tracking-tighter md:text-5xl lg:text-6xl font-heading leading-[0.9]">
                                {extractString(typedPlaybook.title, locale)}
                            </h1>
                            {typedPlaybook.description && (
                                <p className="max-w-2xl text-lg text-white/70 font-sans leading-relaxed">
                                    {extractString(typedPlaybook.description, locale)}
                                </p>
                            )}
                            <div className="flex flex-wrap items-center gap-6 pt-4">
                                <div className="flex items-center gap-2 text-sm text-white/60">
                                    <Badge variant="inverse" className="px-3 py-1 text-sm font-normal">
                                        {chapters.length} Chapters
                                    </Badge>
                                </div>
                                {typedPlaybook.gatedPdfUrl && (
                                    <GatedPdfButton pdfUrl={typedPlaybook.gatedPdfUrl} locale={locale} />
                                )}
                            </div>
                        </div>

                        {typedPlaybook.coverImage && (
                            <div className="relative hidden lg:block">
                                <div className="aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-brand-950/40 shadow-2xl">
                                    <Image
                                        src={urlFor(typedPlaybook.coverImage).url()}
                                        alt={typedPlaybook.coverImage.alt || extractString(typedPlaybook.title, locale)}
                                        fill
                                        className="object-cover"
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-6 py-16">
                <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
                    <div>
                        <h2 className="mb-8 text-2xl font-bold font-heading tracking-tighter leading-[1.1] text-white">Table of Contents</h2>
                        <div className="space-y-4">
                            {chapters.map((chapter: any) => (
                                <Link
                                    key={chapter._id}
                                    href={`/hub/s-corp-playbook/${chapter.slug}`}
                                    className="group flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-4 transition-all hover:bg-white/10 hover:border-gold-500/30"
                                >
                                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold-500/20 text-gold-300 text-sm font-bold">
                                        {chapter.chapterNumber}
                                    </span>
                                    <div className="flex-1">
                                        <h3 className="font-medium text-white group-hover:text-gold-200 transition-colors">
                                            {extractString(chapter.title, locale)}
                                        </h3>
                                        {chapter.isGated && (
                                            <span className="flex items-center gap-1 text-xs text-white/50 mt-1">
                                                <MessageCircle className="h-3 w-3" aria-hidden="true" />
                                                {locale === "es" ? "Orientación opcional" : "Optional guidance"}
                                            </span>
                                        )}
                                    </div>
                                    <ArrowRight className="h-4 w-4 text-white/30 group-hover:translate-x-1 group-hover:text-gold-300 transition-all" />
                                </Link>
                            ))}
                        </div>
                    </div>

                    <div className="hidden lg:block">
                        <div className="sticky top-[calc(var(--header-height)+1.5rem)]">
                            <PlaybookNav
                                playbookTitle={extractString(typedPlaybook.title, locale)}
                                chapters={chapters}
                                locale={locale}
                            />
                        </div>
                    </div>
                </div>
            </section>

            <Footer />
        </main>
    );
}
