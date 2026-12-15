import type { Metadata } from "next";
import Link from "next/link";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { TaxAnalysisForm } from "./TaxAnalysisForm";
import { LandingHero } from "./LandingHero";
import { LandingBentoGrid } from "./LandingBentoGrid";
import { RevenueTierGrid } from "./RevenueTierGrid";
import { LandingTrustSignals } from "./LandingTrustSignals";
import { industryCopy, type AnalysisSlug } from "./industryCopy";

export type AnalysisPageProps = { params: Promise<{ locale: string }> };

function heading(locale: string) {
    return locale === "es" ? "Análisis fiscal gratuito para" : "Free Tax Savings Analysis for";
}

export function analysisMetadata(slug: AnalysisSlug, locale: string): Metadata {
    const { audience, description } = industryCopy(slug, locale);
    const title = `${heading(locale)} ${audience}`;
    const alternates = localizedAlternates(locale, `/tax-savings-analysis/${slug}`);
    return {
        title: `${title} | Union National Tax`,
        description,
        alternates,
        openGraph: { title, description, url: `https://unionnationaltax.com/${locale}/tax-savings-analysis/${slug}`, siteName: "Union National Tax" },
    };
}

export function AnalysisLanding({ slug, locale }: { slug: AnalysisSlug; locale: string }) {
    const es = locale === "es";
    const industry = slug === "contractors" ? "construction" : slug;
    const { audience, description, topics, tiers } = industryCopy(slug, locale);
    const service = {
        "@context": "https://schema.org",
        "@type": "Service",
        name: `${heading(locale)} ${audience}`,
        description,
        url: `https://unionnationaltax.com/${locale}/tax-savings-analysis/${slug}`,
        areaServed: { "@type": "State", name: "Utah" },
        provider: { "@type": "Organization", name: "Union National Tax LLC", url: "https://unionnationaltax.com" },
    };

    return (
        <div className="min-h-screen bg-brand-950 font-sans flex flex-col antialiased selection:bg-gold-500 selection:text-white">
            <HeaderWrapper />
            <main id="main-content" tabIndex={-1} className="flex-grow">
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(service).replace(/</g, "\\u003c") }} />
                <LandingHero
                    badge="Union National Tax · Orem, Utah"
                    title={heading(locale)}
                    titleHighlight={audience}
                    subtitle={description}
                    ctaPrimary={es ? "Solicitar mi análisis" : "Get My Free Analysis"}
                    ctaSecondary={es ? "Ver otros sectores" : "Explore other industries"}
                    locale={locale}
                    trustSignals={es ? ["Sin costo", "Según tu sector", "Planificación todo el año"] : ["Free analysis", "Industry specific", "Year-round planning"]}
                    industry={industry}
                />
                <LandingBentoGrid
                    variant="dark"
                    title={es ? "Qué puedes revisar" : "What you can review"}
                    items={topics.map(([icon, title, detail], index) => ({
                        icon, title, description: detail, className: index < 2 ? "md:col-span-3" : "md:col-span-2",
                    }))}
                />
                <LandingBentoGrid
                    variant="dark"
                    title={es ? "Cómo funciona" : "How it works"}
                    items={[
                        {
                            icon: "FileText",
                            title: es ? "Completa la solicitud" : "Complete the form",
                            description: es ? "Indica tus datos de contacto, el tipo de negocio y el rango de ingresos." : "Enter your contact details, business type and revenue range.",
                        },
                        {
                            icon: "Clock",
                            title: es ? "Revisión por sector" : "Industry review",
                            description: es ? "Usamos esos datos para identificar temas fiscales que podrían corresponder a tu negocio." : "We use these details to identify tax issues that may apply to your business.",
                        },
                        {
                            icon: "TrendingUp",
                            title: es ? "Evalúa tus opciones" : "Review your options",
                            description: es ? "Consulta con un profesional qué requisitos debes cumplir antes de aplicar una deducción." : "Discuss the requirements with a tax professional before claiming a deduction.",
                        },
                    ]}
                />
                <RevenueTierGrid
                    title={slug === "real-estate"
                        ? (es ? "Ejemplos por valor de la cartera" : "Examples by portfolio value")
                        : (es ? "Ejemplos por ingresos anuales" : "Examples by annual revenue")}
                    subtitle={es ? "Estas cifras ilustran escenarios hipotéticos. El ahorro real depende de tus circunstancias y puede ser cero." : "These figures illustrate hypothetical scenarios. Actual savings depend on your circumstances and may be zero."}
                    className="border-t border-white/5"
                    locale={locale}
                    tiers={tiers.map(([range, savings, deductions]) => ({ range, savings, deductions }))}
                />
                <LandingTrustSignals
                    variant="dark"
                    title={es ? "Conoce a Union National Tax" : "About Union National Tax"}
                    items={[
                        {
                            icon: "Building2", title: "Union National Tax LLC", subtitle: "Orem, Utah",
                            description: es ? "Atendemos a dueños de negocios en todo Utah." : "We serve business owners across Utah.",
                        },
                        {
                            icon: "Users", title: es ? "Tu sector" : "Your industry", subtitle: es ? "Revisión fiscal" : "Tax review",
                            description: es ? "El análisis tiene en cuenta el tipo de negocio y sus ingresos." : "The analysis considers your industry and revenue range.",
                        },
                        {
                            icon: "Star", title: "Jason Astwood, EA", subtitle: es ? "Agente inscrito" : "Enrolled Agent",
                            description: es ? "Jason fundó Union National Tax y trabaja con dueños de negocios." : "Jason founded Union National Tax and works with business owners.",
                        },
                        {
                            icon: "Clock", title: es ? "Todo el año" : "Year-round planning", subtitle: es ? "Decisiones fiscales" : "Tax decisions",
                            description: es ? "Puedes revisar decisiones fiscales antes del cierre del año." : "Review decisions before the end of the tax year.",
                        },
                    ]}
                />
                <section id="get-started" tabIndex={-1} className="scroll-mt-24 py-16 lg:py-28 px-4 bg-brand-950 border-t border-white/5">
                    <div className="max-w-xl mx-auto">
                        <TaxAnalysisForm industry={industry} source={`meta-${slug}-tax-analysis`} />
                        <Link href={`/${locale}/tax-planning`} className="block mt-8 py-3 text-center text-gold-200 underline underline-offset-4">
                            {es ? "Conoce nuestros servicios de planificación fiscal" : "Explore our tax planning services"}
                        </Link>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}
