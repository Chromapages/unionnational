"use client";
import { SanityBlock } from "@/types/sanity";

import { PortableText, type PortableTextBlockComponent } from "next-sanity";
import { Link as ScrollLink } from "react-scroll";
import { Info, ChevronRight, Menu, X } from "lucide-react";
import { useRef, useState } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { safeHref } from "@/lib/security/content-urls";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

interface Heading {
    id: string;
    text: string;
    level: number;
}

const headingId = (text: string) => text.toLowerCase().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");

function legalHeading(Tag: "h1" | "h2" | "h3" | "h4", className?: string): PortableTextBlockComponent {
    return function Heading({ children, value }) {
        const id = headingId(value.children?.map(child => "text" in child && typeof child.text === "string" ? child.text : "").join("") || "");
        return <Tag id={id} tabIndex={-1} className={className}>{children}</Tag>;
    };
}

const legalHeadings = {
    h1: legalHeading("h1", "scroll-mt-[calc(var(--header-height)+1.5rem)]"),
    h2: legalHeading("h2", "text-2xl font-bold text-brand-900 mt-12 mb-6 scroll-mt-[calc(var(--header-height)+1.5rem)] font-heading"),
    h3: legalHeading("h3", "text-xl font-bold text-brand-900 mt-8 mb-4 scroll-mt-[calc(var(--header-height)+1.5rem)] font-heading"),
    h4: legalHeading("h4", "scroll-mt-[calc(var(--header-height)+1.5rem)]"),
};

interface LegalContentClientProps {
    body: SanityBlock[];
    title: string;
}

export function LegalContentClient({ body, title }: LegalContentClientProps) {
    const t = useTranslations("LegalPage");
    const [activeId, setActiveId] = useState<string>("");
    const [isMobileTocOpen, setIsMobileTocOpen] = useState(false);
    const jumpingToHeading = useRef(false);

    // Extract headings for TOC
    const headings: Heading[] = (body || [])
        .filter((block) => block._type === "block" && /^h[1-4]$/.test(block.style || ""))
        .map((block) => {
            const text = block.children?.map((c) => c.text).join("") || "";
            const id = headingId(text);
            return {
                id,
                text,
                level: parseInt((block.style || "h2").replace("h", ""), 10),
            };
        });

    // Custom components for PortableText to include IDs and "Plain Language" callouts
    const components = {
        marks: {
            link: ({ children, value }: { children?: React.ReactNode; value?: { href?: unknown } }) => {
                const href = safeHref(value?.href, { contact: true });
                return href ? <a href={href} rel="noopener noreferrer">{children}</a> : <>{children}</>;
            },
        },
        block: {
            ...legalHeadings,
            normal: ({ children }: any) => {
                // Simple logic for "Plain Language" callouts: if text starts with "Plain Language:"
                const text = Array.isArray(children) ? children[0] : children;
                if (typeof text === 'string' && text.startsWith('Plain Language:')) {
                    return (
                        <div className="my-8 p-4 bg-gold-50/50 border-l-4 border-gold-500 rounded-r-lg flex gap-4">
                            <Info className="w-5 h-5 text-gold-600 shrink-0 mt-0.5" />
                            <div>
                                <span className="block text-[10px] font-bold uppercase tracking-wider text-gold-700 mb-1">{t("plainLanguage")}</span>
                                <p className="text-sm text-gold-900/80 leading-relaxed italic">{text.replace('Plain Language:', '').trim()}</p>
                            </div>
                        </div>
                    );
                }
                return <p className="mb-4 leading-relaxed text-brand-900/80">{children}</p>;
            }
        },
        list: {
            bullet: ({ children }: any) => <ul className="list-disc pl-6 mb-6 space-y-2 text-brand-900/80">{children}</ul>,
            number: ({ children }: any) => <ol className="list-decimal pl-6 mb-6 space-y-2 text-brand-900/80">{children}</ol>,
        },
    };

    return (
            <div className="relative grid grid-cols-1 lg:grid-cols-[1fr_250px] gap-12 items-start">
                {/* Main Content */}
                <div className="prose prose-slate max-w-none prose-headings:font-heading prose-p:font-sans">
                    <PortableText value={body} components={components} />
                </div>

                {/* Desktop Sidebar TOC */}
                <aside className="hidden lg:block sticky top-[calc(var(--header-height)+1.5rem)] self-start border-l border-slate-200 pl-6 py-2">
                    <h4 className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-400 mb-6">{t("contents")}</h4>
                    <nav className="space-y-4">
                        {headings.map((heading) => (
                            <ScrollLink
                                key={heading.id}
                                to={heading.id}
                                spy={true}
                                smooth={true}
                                offset={-100}
                                duration={500}
                                onSetActive={() => setActiveId(heading.id)}
                                className={cn(
                                    "block text-sm cursor-pointer transition-all duration-300",
                                    heading.level > 2 ? "pl-4 text-xs" : "",
                                    activeId === heading.id
                                        ? "text-gold-600 font-semibold translate-x-1"
                                        : "text-slate-500 hover:text-brand-900"
                                )}
                            >
                                {heading.text}
                            </ScrollLink>
                        ))}
                    </nav>
                </aside>

                <Popover open={isMobileTocOpen} onOpenChange={setIsMobileTocOpen}>
                    <PopoverTrigger asChild>
                        <Button unstyled
                            type="button"
                            aria-label={t(isMobileTocOpen ? "closeContents" : "openContents")}
                            className="lg:hidden fixed bottom-8 right-8 z-50 flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-brand-900 text-white shadow-2xl motion-safe:active:scale-95 motion-safe:transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                        >
                            {isMobileTocOpen ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent
                        side="top"
                        align="end"
                        sideOffset={16}
                        collisionPadding={16}
                        aria-label={t("jump")}
                        className="max-h-[min(60vh,var(--radix-popover-content-available-height))] w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-2xl p-4 shadow-2xl lg:hidden"
                        onOpenAutoFocus={event => {
                            const firstLink = event.target instanceof HTMLElement ? event.target.querySelector<HTMLAnchorElement>("a[href]") : null;
                            if (!firstLink) return;
                            event.preventDefault();
                            firstLink.focus({ preventScroll: true });
                        }}
                        onCloseAutoFocus={event => {
                            if (jumpingToHeading.current) event.preventDefault();
                            jumpingToHeading.current = false;
                        }}
                    >
                        <h4 className="mb-2 text-sm font-semibold text-brand-900">{t("jump")}</h4>
                        <nav aria-label={t("jump")} className="divide-y divide-brand-100">
                            {headings.map((heading) => (
                                <a
                                    key={heading.id}
                                    href={`#${heading.id}`}
                                    onClick={event => {
                                        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                                        jumpingToHeading.current = true;
                                        setIsMobileTocOpen(false);
                                    }}
                                    className="flex min-h-11 items-center justify-between gap-2 rounded-sm py-2 font-medium text-brand-900 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-900"
                                >
                                    <span>{heading.text}</span>
                                    <ChevronRight className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
                                </a>
                            ))}
                        </nav>
                    </PopoverContent>
                </Popover>
            </div>
    );
}
