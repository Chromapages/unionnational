import type { LucideIcon } from "lucide-react";

interface IndustryBentoProps {
    title: string;
    items: { title: string; description: string; icon: LucideIcon }[];
}

export function IndustryBento({ title, items }: IndustryBentoProps) {
    return (
        <section className="bg-slate-50 px-5 py-12 sm:px-8 lg:py-20">
            <div className="mx-auto max-w-7xl">
                <h2 className="mb-8 text-balance font-heading text-3xl font-bold tracking-tight text-brand-950 sm:text-5xl">{title}</h2>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map(({ title, description, icon: Icon }) => (
                        <article key={title} className="min-w-0 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
                            <span className="mb-5 inline-flex size-12 items-center justify-center rounded-xl bg-brand-950 text-gold-400">
                                <Icon aria-hidden="true" size={24} />
                            </span>
                            <h3 className="mb-3 font-heading text-2xl font-bold leading-tight text-brand-950">{title}</h3>
                            <p className="leading-relaxed text-slate-700">{description}</p>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
}
