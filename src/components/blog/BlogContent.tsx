import { PortableText, type PortableTextComponents } from "@portabletext/react";
import type { SanityBlock } from "@/types/sanity";
import { safeHref } from "@/lib/security/content-urls";

interface BlogContentProps {
    value: SanityBlock[];
}

const components: PortableTextComponents = {
    block: {
        h1: ({ children }) => <h1 className="text-3xl md:text-4xl font-bold font-heading text-brand-900 mt-12 mb-6">{children}</h1>,
        h2: ({ children }) => <h2 className="text-2xl md:text-3xl font-bold font-heading text-brand-900 mt-10 mb-5">{children}</h2>,
        h3: ({ children }) => <h3 className="text-xl md:text-2xl font-bold font-heading text-brand-900 mt-8 mb-4">{children}</h3>,
        normal: ({ children }) => <p className="text-lg leading-relaxed text-brand-900 mb-6 font-sans font-normal antialiased">{children}</p>,
        blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-gold-500 pl-6 py-2 my-8 italic text-xl text-brand-900/80 font-body bg-slate-50 rounded-r-lg">
                &quot;{children}&quot;
            </blockquote>
        ),
    },
    list: {
        bullet: ({ children }) => <ul className="list-disc pl-6 mb-6 space-y-2 text-lg text-brand-900 font-sans">{children}</ul>,
        number: ({ children }) => <ol className="list-decimal pl-6 mb-6 space-y-2 text-lg text-brand-900 font-sans">{children}</ol>,
    },
    listItem: {
        bullet: ({ children }) => <li className="pl-2">{children}</li>,
        number: ({ children }) => <li className="pl-2">{children}</li>,
    },
    marks: {
        link: ({ children, value }) => {
            const href = safeHref(value?.href, { contact: true });
            if (!href) return <>{children}</>;
            const rel = href.startsWith("https://") ? "noreferrer noopener" : undefined;
            return (
                <a
                    href={href}
                    rel={rel}
                    className="font-medium text-brand-900 underline decoration-2 underline-offset-2 hover:text-brand-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900"
                >
                    {children}
                </a>
            );
        },
        strong: ({ children }) => <strong className="font-bold text-brand-900">{children}</strong>,
    },
};

export function BlogContent({ value }: BlogContentProps) {
    return (
        <div className="prose prose-lg prose-slate max-w-none wrap-anywhere text-brand-900">
            <PortableText value={value} components={components} />
        </div>
    );
}
