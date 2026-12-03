"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { SanityBlogPost } from "@/types/sanity";
import { Card } from "@/components/ui/Card";

export function BlogCard({ post }: { post: SanityBlogPost }) {
    const t = useTranslations("Blog");

    return (
        <Card asChild className="group flex h-full min-w-0 flex-col items-start gap-3 p-5 text-brand-900 hover:border-brand-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900 sm:p-6"><Link
            href={`/blog/${post.slug}`}
        >
            <h3 className="wrap-anywhere font-heading text-2xl font-bold leading-tight">
                {post.title}
            </h3>
            {post.excerpt && <p className="wrap-anywhere text-base leading-relaxed text-slate-700">{post.excerpt}</p>}
            <span className="mt-auto inline-flex items-center gap-2 pt-1 text-sm font-semibold underline underline-offset-4">
                {t("readArticle")} <ArrowRight size={16} aria-hidden="true" />
            </span>
        </Link></Card>
    );
}
