import { Metadata } from "next";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { ConstructionAssessmentForm } from "@/components/intake/ConstructionAssessmentForm";
import { 
    CheckCircle2, 
    ShieldCheck, 
    Target, 
    TrendingUp, 
    Building2,
    ChevronDown,
    ArrowRight
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { Button } from "@/components/ui/Button";

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await props.params;
    const baseUrl = "https://unionnationaltax.com";
    const path = "/construction-profitability-assessment";
    const es = locale === "es";
    const title = es ? "Rentabilidad de su constructora | Union National Tax" : "Construction Profitability Assessment | Union National Tax";
    const description = es
        ? "Responda cinco preguntas sobre ingresos, costos por obra y flujo de caja. Vea su puntuación y los aspectos de su constructora que conviene revisar."
        : "Answer five questions about revenue, job costs and cash flow to see your construction profitability score and areas to review.";
    return {
        title,
        description,
        openGraph: {
            title, description, url: `${baseUrl}/${locale}${path}`,
            images: [`${baseUrl}/images/og-construction.png`],
        },
        alternates: localizedAlternates(locale, path),
    };
}

export default async function ConstructionAssessmentPage({ params }: { params: Promise<{ locale: string }> }) {
    const es = (await params).locale === "es";
    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: es ? "Evaluación de rentabilidad para constructoras" : "Construction Profitability Assessment",
        inLanguage: es ? "es" : "en",
        url: `https://unionnationaltax.com/${es ? "es" : "en"}/construction-profitability-assessment`,
    };

    return (
        <main className="min-h-screen bg-surface flex flex-col">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <HeaderWrapper />
            
            <div className="flex-1">
                {/* Hero Section */}
            <section id="main-content" tabIndex={-1} className="relative pt-24 pb-20 lg:pt-32 lg:pb-32 overflow-hidden bg-brand-950">
                    <div className="absolute top-0 right-0 w-full h-full opacity-10 pointer-events-none">
                        <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-gold-500 rounded-full blur-[120px]" />
                        <div className="absolute bottom-[0%] left-[-10%] w-[500px] h-[500px] bg-brand-500 rounded-full blur-[100px]" />
                    </div>
                    
                    <div className="container relative z-10 px-6 mx-auto text-center">
                        <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gold-500 text-[10px] font-black uppercase tracking-[0.3em] mb-8 animate-fade-in">
                            <Target size={14} /> {es ? "Evaluación para contratistas" : "Performance Analysis Tool"}
                        </div>
                        
                        <h1 className="text-3xl md:text-6xl lg:text-7xl font-black text-white font-heading tracking-tighter mb-8 leading-tight uppercase italic animate-slide-up">
                            {es ? "Evalúe la rentabilidad" : "Measure profitability"} <br />
                            <span className="text-gold-500">{es ? "de su constructora" : "in your construction business"}</span>
                        </h1>
                        
                        <p className="text-lg md:text-2xl text-slate-400 max-w-3xl mx-auto mb-12 font-light leading-relaxed animate-slide-up delay-100">
                            {es ? "Responda cinco preguntas e ingrese sus datos de contacto para ver su puntuación sobre 80 y las áreas que conviene revisar." : "Answer five questions and enter your contact details to see your score out of 80 and areas to review."}
                        </p>

                        <div className="flex justify-center animate-bounce-subtle">
                            <ChevronDown className="text-gold-500 opacity-50" size={32} />
                        </div>
                    </div>

                    {/* Trust Signals */}
                    <div className="mt-16 border-t border-white/5 bg-white/5 py-8">
                        <div className="container px-6 mx-auto">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 items-center justify-items-center opacity-60 grayscale hover:grayscale-0 transition-all duration-500">
                                {(es ? ["Costos por obra", "Flujo de caja", "Presupuestos", "Revisión financiera"] : [
                                    "Job Costing",
                                    "Cash Flow",
                                    "Estimating",
                                    "Financial Reviews"
                                ]).map((signal) => (
                                    <span key={signal} className="text-[10px] font-bold text-white uppercase tracking-[0.2em] text-center [overflow-wrap:anywhere]">
                                        {signal}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                {/* Form Section */}
                <section id="assessment" className="py-20 lg:py-32 -mt-16 lg:-mt-24 relative z-20">
                    <div className="container px-6 mx-auto">
                        <ConstructionAssessmentForm />
                    </div>
                </section>

                {/* Is This For You Section */}
                <section className="py-24 bg-white">
                    <div className="container px-6 mx-auto">
                        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
                            <div className="space-y-8">
                                <h2 className="text-3xl sm:text-4xl font-bold text-brand-900 font-heading tracking-tight uppercase">
                                    {es ? "¿Le conviene esta evaluación?" : "Is This Assessment Right For You?"}
                                </h2>
                                <p className="text-brand-900/60 text-lg leading-relaxed font-light italic">
                                    {es ? "Compare lo que factura por cada obra con lo que le queda después de pagar mano de obra y materiales." : "\"Most contractors are excellent at their trade but struggle with the business of construction. We're here to bridge that gap.\""}
                                </p>
                                <div className="space-y-4">
                                    {[
                                        es ? "Sus ingresos superan los $500,000, pero el saldo bancario no lo refleja." : "You’re doing $500k+ in revenue but your bank balance doesn’t reflect it.",
                                        es ? "Le cuesta seguir los costos de cada obra en tiempo real." : "You struggle to track real-time job costs on a project-by-project basis.",
                                        es ? "Los impuestos imprevistos agotan sus reservas de efectivo." : "You’re tired of tax surprises that wipe out your cash reserves.",
                                        es ? "Quiere crecer sin perder el control de los márgenes." : "You want to scale but feel like you’re losing control of your margins."
                                    ].map((point, i) => (
                                        <div key={i} className="flex items-start gap-4">
                                            <CheckCircle2 className="text-gold-500 shrink-0 mt-1" size={20} />
                                            <p className="text-brand-900 font-medium">{point}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="relative aspect-square bg-slate-50 rounded-[3rem] overflow-hidden shadow-2xl border-8 border-white group">
                                <div className="absolute inset-0 bg-brand-900/5 group-hover:bg-brand-900/0 transition-all" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <Building2 size={120} className="text-brand-900/10 group-hover:scale-110 transition-transform duration-700" />
                                </div>
                                <div className="absolute bottom-4 left-4 right-4 bg-white/90 backdrop-blur-md p-4 sm:p-8 rounded-2xl border border-slate-100 shadow-xl">
                                    <p className="text-brand-900 font-black text-sm uppercase tracking-widest mb-2">{es ? "¿Para quién es?" : "Expert Strategy"}</p>
                                    <p className="text-brand-900/60 text-xs italic leading-relaxed">{es ? "Para contratistas generales, especialistas en oficios y promotores de vivienda." : "Built for General Contractors, Specialty Trades, and Residential Developers."}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* What's Inside Section */}
                <section className="py-24 bg-slate-50 border-y border-slate-100">
                    <div className="container px-6 mx-auto">
                        <div className="text-center mb-20">
                            <h2 className="text-3xl sm:text-4xl font-bold text-brand-900 font-heading tracking-tight uppercase mb-4">
                                {es ? "¿Qué temas cubre la guía?" : "What's Inside The Blueprint?"}
                            </h2>
                            <p className="text-brand-900/50 uppercase tracking-widest font-black text-[10px]">{es ? "Tres áreas para revisar en su empresa." : "Everything you need to secure your construction empire."}</p>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            {[
                                {
                                    title: es ? "Protección de márgenes" : "Profit Protection",
                                    desc: es ? "Calcule el margen neto por obra y compárelo con el presupuesto." : "Learn how to calculate and maintain a 20%+ net margin across every single job.",
                                    icon: ShieldCheck
                                },
                                {
                                    title: es ? "Flujo de caja" : "Cash Flow OS",
                                    desc: es ? "Coordine la facturación por avance de obra con la compra de materiales." : "A proven system for managing progressive billing and material procurement without stress.",
                                    icon: TrendingUp
                                },
                                {
                                    title: es ? "Planificación fiscal" : "Tax Dominance",
                                    desc: es ? "Revise las opciones de tributación como S Corp y los estudios de segregación de costos." : "Advanced S-Corp and Cost Segregation strategies specifically for construction firms.",
                                    icon: Target
                                }
                            ].map((item, i) => (
                                <div key={i} className="bg-white p-10 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all group">
                                    <item.icon className="text-gold-500 mb-6 group-hover:scale-110 transition-transform" size={40} />
                                    <h3 className="text-xl font-bold text-brand-900 mb-4 uppercase tracking-tight">{item.title}</h3>
                                    <p className="text-brand-900/60 text-sm leading-relaxed font-light">{item.desc}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* FAQ Section */}
                <section className="py-24 bg-white">
                    <div className="container px-6 mx-auto max-w-4xl">
                        <h2 className="text-3xl font-bold text-brand-900 font-heading tracking-tight uppercase mb-12 text-center">{es ? "Preguntas frecuentes" : "Frequently Asked Questions"}</h2>
                        <div className="space-y-6">
                            {[
                                {
                                    q: es ? "¿Qué información necesito?" : "What information do I need?",
                                    a: es ? "Indique sus ingresos anuales aproximados y cómo revisa los costos, los presupuestos y el flujo de caja." : "Give your approximate annual revenue and describe how you review costs, estimates and cash flow."
                                },
                                {
                                    q: es ? "¿Cómo obtengo los resultados?" : "How do I get my results?",
                                    a: es ? "Después de enviar sus respuestas y datos de contacto, verá su puntuación en pantalla." : "After you submit your answers and contact details, your score appears on screen."
                                },
                                {
                                    q: es ? "¿Cuánto cuesta?" : "What does it cost?",
                                    a: es ? "La evaluación inicial es gratuita." : "The initial assessment is free."
                                }
                            ].map((faq, i) => (
                                <div key={i} className="p-8 rounded-2xl bg-slate-50 border border-slate-100 space-y-4">
                                    <h3 className="font-bold text-brand-900 uppercase tracking-tight text-sm flex items-center gap-3">
                                        <div className="w-6 h-6 rounded-full bg-gold-500 text-brand-900 flex items-center justify-center text-[10px] font-black">{es ? "P" : "Q"}</div>
                                        {faq.q}
                                    </h3>
                                    <p className="text-brand-900/60 text-sm italic font-light pl-9">{faq.a}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Final CTA Strip */}
                <section className="py-20 bg-brand-900 text-white text-center">
                    <div className="container px-6 mx-auto">
                        <h2 className="text-3xl md:text-3xl sm:text-4xl font-bold font-heading uppercase tracking-tighter mb-8 italic">
                            {es ? "Revise sus márgenes por obra" : "Review your job margins"}
                        </h2>
                        <Button asChild unstyled><Link
                            href="#assessment"
                            className="bg-gold-500 text-brand-950 font-black px-12 py-5 rounded-2xl hover:bg-white transition-all text-sm uppercase tracking-widest inline-flex items-center gap-4"
                        >
                            {es ? "Iniciar evaluación gratuita" : "Start Your Free Assessment"} <ArrowRight size={18} />
                        </Link></Button>
                        <p className="mt-6">
                            <Link href="/industries/construction" className="underline underline-offset-4">
                                {es ? "Servicios fiscales para contratistas" : "Tax services for contractors"}
                            </Link>
                        </p>
                    </div>
                </section>
            </div>

            <Footer />
        </main>
    );
}
