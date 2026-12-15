import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnalysisLanding, analysisMetadata } from "./AnalysisLanding";

vi.mock("@/components/layout/HeaderWrapper", () => ({ HeaderWrapper: () => null }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));
vi.mock("./TaxAnalysisForm", () => ({
    TaxAnalysisForm: ({ industry, source }: { industry: string; source: string }) =>
        <form aria-label={industry} data-source={source} />,
}));

const audiences = [
    { slug: "contractors", industry: "construction", en: "Utah Contractors", es: "contratistas de Utah" },
    { slug: "hospitality", industry: "hospitality", en: "Utah Restaurants and Hotels", es: "restaurantes y hoteles de Utah" },
    { slug: "real-estate", industry: "real-estate", en: "Utah Real Estate Investors", es: "inversionistas inmobiliarios de Utah" },
] as const;

for (const locale of ["en", "es"] as const) {
    describe(locale + " tax analysis", () => {
        it.each(audiences)("keeps $slug search, links and form routing consistent", (audience) => {
            const { slug, industry } = audience;
            const es = locale === "es";
            const title = (es ? "Análisis fiscal gratuito para " : "Free Tax Savings Analysis for ") + audience[locale];
            const url = "https://unionnationaltax.com/" + locale + "/tax-savings-analysis/" + slug;
            const metadata = analysisMetadata(slug, locale);
            const { container } = render(<AnalysisLanding locale={locale} slug={slug} />);
            expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
            expect(metadata.alternates?.canonical).toBe(url);
            expect(metadata.openGraph).toMatchObject({ title, url });
            const schema = container.querySelector('script[type="application/ld+json"]');
            expect(JSON.parse(schema!.textContent!)).toMatchObject({
                "@type": "Service", name: title, url, description: metadata.description,
            });
            expect(screen.getByRole("link", { name: es ? "Solicitar mi análisis" : "Get My Free Analysis" }))
                .toHaveAttribute("href", "#get-started");
            expect(screen.getByRole("form", { name: industry }).closest("#get-started form"))
                .toHaveAttribute("data-source", "meta-" + slug + "-tax-analysis");
            expect(screen.getByRole("link", { name: es ? /servicios de planificación/ : /tax planning services/ }))
                .toHaveAttribute("href", "/" + locale + "/tax-planning");
            expect(screen.getByText(es ? /puede ser cero/ : /may be zero/)).toBeInTheDocument();
            expect(screen.getByText(slug === "real-estate"
                ? (es ? "Ejemplos por valor de la cartera" : "Examples by portfolio value")
                : (es ? "Ejemplos por ingresos anuales" : "Examples by annual revenue"))).toBeInTheDocument();
        });
    });
}
