import Link from "next/link";
import { ArrowRight } from "lucide-react";

const sectors = [
    ["construction", "Construction", "Construcción", "Track job costs and cash flow", "Controle los costos por obra y el flujo de caja"],
    ["restaurants", "Restaurants", "Restaurantes", "Review food and labor costs", "Revise los costos de alimentos y personal"],
    ["real-estate", "Real estate", "Bienes raíces", "Plan for rental income and expenses", "Planifique los ingresos y gastos de alquiler"],
    ["e-commerce", "E-commerce", "Comercio electrónico", "Manage inventory and sales tax", "Organice el inventario y los impuestos sobre las ventas"],
] as const;

export function IndustryListSchema({ locale }: { locale: string }) {
    const schema = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        itemListElement: sectors.map(([slug, en, es], index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: locale === "es" ? es : en,
            url: `https://unionnationaltax.com/${locale}/industries/${slug}`,
        })),
    };
    return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />;
}

export function GuideDirectory({ locale }: { locale: string }) {
    const spanish = locale === "es";
    return (
        <nav aria-labelledby="industry-links" className="mt-12 border-t border-white/20 pt-8">
            <IndustryListSchema locale={locale} />
            <h2 id="industry-links" className="font-heading text-2xl font-bold">
                {spanish ? "Elija su sector" : "Choose your industry"}
            </h2>
            <ul className="mt-5 grid gap-4 md:grid-cols-2">
                {sectors.map(([slug, en, es, detail, detalle]) => (
                    <li key={slug}>
                        <Link href={`/${locale}/industries/${slug}`} prefetch={false}
                            className="flex h-full items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/5 p-5 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-300">
                            <span>
                                <span className="block text-lg font-bold text-gold-200">{spanish ? es : en}</span>
                                <span className="mt-1 block text-sm leading-relaxed text-white/90">{spanish ? detalle : detail}</span>
                            </span>
                            <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
