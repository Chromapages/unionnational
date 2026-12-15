import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Button } from "@/components/ui/Button";

interface IndustryHeroProps {
    industry: "real-estate" | "e-commerce";
    locale: string;
    name: string;
    title: string;
    highlight: string;
    subtitle: string;
    topics: string[];
}

export function IndustryHero({ industry, locale, name, title, highlight, subtitle, topics }: IndustryHeroProps) {
    const es = locale === "es";
    const base = "https://unionnationaltax.com/" + locale;
    const trail = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            { "@type": "ListItem", position: 1, name: es ? "Inicio" : "Home", item: base },
            { "@type": "ListItem", position: 2, name: es ? "Industrias" : "Industries", item: base + "/industries" },
            { "@type": "ListItem", position: 3, name, item: base + "/industries/" + industry },
        ],
    };
    return (
        <section className="bg-brand-950 text-white">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(trail).replace(/</g, "\\u003c") }} />
            <div className="mx-auto max-w-7xl px-5 pt-8 pb-12 sm:px-8 lg:pb-20">
                <Breadcrumbs variant="dark" items={[
                    { label: es ? "Industrias" : "Industries", href: "/industries" },
                    { label: name, href: `/industries/${industry}` },
                ]} />
                <div className="mt-10 grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
                    <div className="min-w-0 lg:col-span-7">
                        <h1 className="text-balance font-heading text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl xl:text-7xl">
                            {title} <span className="italic text-gold-400">{highlight}</span>
                        </h1>
                        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-200 sm:text-xl">{subtitle}</p>
                        <Button asChild unstyled>
                            <Link href="/intake" className="mt-8 inline-flex min-h-14 max-w-full items-center gap-3 rounded-xl bg-gold-500 px-6 py-4 text-center font-bold text-brand-950 hover:bg-gold-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                                {es ? "Solicitar una consulta" : "Request a consultation"}
                                <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
                            </Link>
                        </Button>
                    </div>
                    <div className="rounded-3xl border border-white/15 bg-white/5 p-6 sm:p-9 lg:col-span-5">
                        <h2 className="font-heading text-2xl font-bold text-gold-400">{es ? "Qué revisamos" : "What we review"}</h2>
                        <ul className="mt-3 divide-y divide-white/15">
                            {topics.map(topic => (
                                <li key={topic} className="flex items-start gap-3 py-4 leading-relaxed">
                                    <CheckCircle2 aria-hidden="true" className="mt-1 size-5 shrink-0 text-gold-400" />
                                    {topic}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </section>
    );
}
