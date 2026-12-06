import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { Pagination, PaginationContent, PaginationItem, PaginationLink } from "@/components/ui/Pagination";
import { cn } from "@/lib/utils";

interface BlogPaginationProps {
    currentPage: number;
    totalPages: number;
}

function pageHref(page: number) {
    return `${page === 1 ? "/blog" : `/blog?page=${page}`}#blog-articles`;
}

function PageDirection({ direction, page, label }: { direction: "prev" | "next"; page?: number; label: string }) {
    const Chevron = direction === "prev" ? ChevronLeft : ChevronRight;
    const className = cn("border border-slate-300 bg-white font-sans sm:w-auto sm:px-3", direction === "next" && "flex-row-reverse");
    const content = <><Chevron className="size-4" aria-hidden="true" /><span className="hidden sm:inline">{label}</span></>;

    return (
        <PaginationItem>
            {page === undefined ? (
                <Button variant="ghost" size="icon" className={className} aria-label={label} disabled>{content}</Button>
            ) : (
                <PaginationLink asChild className={className}>
                    <Link href={pageHref(page)} rel={direction} aria-label={label}>{content}</Link>
                </PaginationLink>
            )}
        </PaginationItem>
    );
}

export function BlogPagination({ currentPage, totalPages }: BlogPaginationProps) {
    const t = useTranslations("Blog.pagination");
    if (totalPages <= 1) return null;

    const firstPage = Math.max(1, Math.min(currentPage - 1, totalPages - 2));

    return (
        <Pagination aria-label={t("label")} className="mt-8 flex-col items-center gap-3">
            <p className="text-sm text-slate-700">{t("status", { page: currentPage, total: totalPages })}</p>
            <PaginationContent>
                <PageDirection direction="prev" page={currentPage > 1 ? currentPage - 1 : undefined} label={t("previous")} />
                {Array.from({ length: Math.min(3, totalPages) }, (_, index) => {
                    const page = firstPage + index;
                    return (
                        <PaginationItem key={page}>
                            <PaginationLink asChild isActive={page === currentPage}>
                                <Link href={pageHref(page)} aria-label={t("page", { page })}>{page}</Link>
                            </PaginationLink>
                        </PaginationItem>
                    );
                })}
                <PageDirection direction="next" page={currentPage < totalPages ? currentPage + 1 : undefined} label={t("next")} />
            </PaginationContent>
        </Pagination>
    );
}
