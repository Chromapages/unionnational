import { Metadata } from "next";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { ProfitabilityAssessmentForm } from "@/components/construction/profitability-assessment/ProfitabilityAssessmentForm";
import { FadeIn } from "@/components/ui/FadeIn";
import { RevealOnScroll } from "@/components/ui/RevealOnScroll";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/Badge";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const es = locale === "es";
    return {
        title: es ? "Costos y márgenes por obra | Union National Tax" : "Construction Profitability Assessment | Job Costing & Margin Control Diagnostic",
        description: es ? "Evalúe el control de costos por obra, los presupuestos y el flujo de caja de su constructora. Identifique qué revisar para proteger sus márgenes." : "Take the free Construction Profitability Assessment to identify where your contracting business is leaking profit through job costing, cash flow, and margin problems.",
        alternates: localizedAlternates(locale, "/construction/profitability-assessment"),
    };
}

export default async function ProfitabilityAssessmentPage({ params }: { params: Promise<{ locale: string }> }) {
    const es = (await params).locale === "es";
    return (
        <div className="min-h-screen bg-surface flex flex-col">
            <HeaderWrapper />
            <main id="main-content" tabIndex={-1} className="flex-1 py-16 lg:py-24">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                    {/* Intro */}
                    <FadeIn>
                        <div className="text-center mb-12 lg:mb-16">
                            <Badge className="mb-6 px-4 py-2 font-bold uppercase tracking-wider">
                                {es ? "Diagnóstico para contratistas" : "Construction Profitability Assessment"}
                            </Badge>
                            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold font-heading text-brand-900 tracking-tight mb-6">
                                {es ? "¿Qué reduce el margen de" : "Find Out Where Your Construction Company Is"}{" "}
                                <span className="italic text-gold-500">{es ? "sus obras?" : "Leaking Profit"}</span>
                            </h1>
                            <p className="text-slate-500 text-lg max-w-2xl mx-auto leading-relaxed">
                                {es ? "Indique los datos de su empresa y responda seis preguntas sobre presupuestos, costos por obra y flujo de caja. Ingrese sus datos de contacto para ver los resultados." : "This 6-section diagnostic identifies gaps in job costing, estimating, cash flow, margin visibility, and project financial control. Answer honestly — there are no wrong answers."}
                            </p>
                        </div>
                    </FadeIn>

                    {/* Form */}
                    <RevealOnScroll>
                        <ProfitabilityAssessmentForm />
                    </RevealOnScroll>

                    {/* Trust note */}
                    <FadeIn>
                        <div className="mt-12 text-center">
                            <p className="text-slate-600 text-sm">
                                {es ? "Consulte cómo tratamos sus datos en nuestra " : "Learn how we use your information in our "}
                                <Link href="/legal/privacy-policy" className="underline">{es ? "política de privacidad" : "privacy policy"}</Link>.
                            </p>
                        </div>
                    </FadeIn>
                </div>
            </main>
            <Footer />
        </div>
    );
}
