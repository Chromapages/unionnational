"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { SanityBlogPost } from "@/types/sanity";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { BlogCard } from "./BlogCard";
import { BlogPagination } from "./BlogPagination";

interface BlogListProps {
    initialPosts: SanityBlogPost[];
    currentPage: number;
    pageSize: number;
}

export function BlogList({ initialPosts, currentPage, pageSize }: BlogListProps) {
    const t = useTranslations("Blog");
    const empty = useTranslations("BlogPage.empty");
    const searchId = useId();
    const headingId = useId();
    const search = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState("");
    const term = query.trim().toLowerCase();
    const offset = (currentPage - 1) * pageSize;
    const posts = term
        ? initialPosts.filter(post => post.title.toLowerCase().includes(term) || post.excerpt?.toLowerCase().includes(term))
        : initialPosts.slice(offset, offset + pageSize);

    if (!initialPosts.length) {
        return (
            <section aria-labelledby={headingId} className="mx-auto max-w-7xl px-6 pb-32 pt-10">
                <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50 px-6 py-20 text-center">
                    <h2 id={headingId} className="font-heading text-2xl font-bold text-brand-900">{empty("title")}</h2>
                    <p className="mx-auto mt-4 max-w-sm text-slate-600">{empty("body")}</p>
                </div>
            </section>
        );
    }

    function clearSearch() {
        setQuery("");
        search.current?.focus();
    }

    return (
        <section id="blog-articles" aria-labelledby={headingId} className="mx-auto max-w-7xl scroll-mt-[calc(var(--header-height)+1rem)] px-4 pb-16 pt-8 sm:px-6 md:pb-24 md:pt-12">
            <h2 id={headingId} className="sr-only">{t("articlesTitle")}</h2>
            <div role="search" className="mb-6 max-w-xl">
                <label htmlFor={searchId} className="mb-2 block text-sm font-semibold">{t("searchLabel")}</label>
                <div className="flex flex-wrap gap-2">
                    <Input unstyled
                        ref={search}
                        id={searchId}
                        type="search"
                        value={query}
                        onChange={event => setQuery(event.target.value)}
                        placeholder={t("searchPlaceholder")}
                        className="min-h-11 min-w-40 flex-1 rounded-lg border border-slate-400 bg-white px-3 text-base placeholder:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                    />
                    {query !== "" && (
                        <Button variant="link" size="sm" onClick={clearSearch} className="rounded-lg font-body font-semibold focus-visible:outline-offset-2">
                            {t("clearSearch")}
                        </Button>
                    )}
                </div>
            </div>
            <p role="status" className="sr-only">{term && (posts.length ? t("resultsCount", { count: posts.length }) : t("noMatchesTitle"))}</p>
            {posts.length ? (
                <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
                    {posts.map(post => <li key={post._id} className="min-w-0"><BlogCard post={post} /></li>)}
                </ul>
            ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="font-heading text-xl font-bold">{t("noMatchesTitle")}</h3>
                    <p className="mt-2 text-slate-700">{t("noMatchesDescription")}</p>
                </div>
            )}
            {!term && <BlogPagination currentPage={currentPage} totalPages={Math.ceil(initialPosts.length / pageSize)} />}
        </section>
    );
}
