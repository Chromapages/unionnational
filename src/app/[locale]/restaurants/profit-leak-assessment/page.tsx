import { Metadata } from "next";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { RestaurantProfitLeakAssessment } from "@/components/intake/RestaurantProfitLeakAssessment";
import {
    CheckCircle2,
    ShieldCheck,
    TrendingUp,
    UtensilsCrossed,
    ChevronDown,
    ArrowRight,
    CreditCard,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { Button } from "@/components/ui/Button";

export async function generateMetadata(props: {
    params: Promise<{ locale: string }>;
}): Promise<Metadata> {
    const { locale } = await props.params;
    const baseUrl = "https://unionnationaltax.com";
    return {
        title: locale === "es" ? "Evaluación de rentabilidad para restaurantes | Union National Tax" : "Restaurant Profit Leak Assessment | Union National Tax",
        description: locale === "es"
            ? "Revise los costos de alimentos y personal, los precios del menú y el crédito FICA por propinas con siete preguntas sobre su restaurante."
            : "Discover exactly where your restaurant revenue is leaking — from prime cost waste and labor burden to missed FICA tip credits. Free assessment for high-volume operators.",
        openGraph: {
            url: `${baseUrl}/${locale}/restaurants/profit-leak-assessment`,
            images: [`${baseUrl}/images/og-restaurant.png`],
        },
        alternates: localizedAlternates(locale, "/restaurants/profit-leak-assessment"),
    };
}

export default async function RestaurantProfitLeakAssessmentPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const es = locale === "es";
    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: es ? "Evaluación de rentabilidad para restaurantes" : "Restaurant Profit Leak Assessment",
        inLanguage: locale,
        url: `https://unionnationaltax.com/${locale}/restaurants/profit-leak-assessment`,
        about: { "@type": "Thing", name: es ? "Costos y márgenes de restaurantes" : "Restaurant costs and margins" },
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
                        <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gold-500 text-[10px] font-black uppercase tracking-widest mb-8 animate-fade-in">
                            <UtensilsCrossed size={14} /> {es ? "Evaluación de rentabilidad" : "Performance Analysis Tool"}
                        </div>

                        <h1 className="text-3xl sm:text-4xl md:text-6xl lg:text-7xl font-black text-white font-heading tracking-tighter mb-8 leading-tight uppercase italic animate-slide-up">
                            {es ? <>¿Qué reduce el margen de su <span className="text-gold-500">restaurante</span>?</> : <>
                            You&apos;re Making $2M in Revenue. <br /> So Why Does Your <span className="text-gold-500">Bank Account</span> Feel Empty?</>}
                        </h1>

                        <p className="text-lg md:text-2xl text-slate-400 max-w-3xl mx-auto mb-12 font-light leading-relaxed animate-slide-up delay-100">
                            {es ? "Responda siete preguntas sobre sus costos, precios y flujo de efectivo. Al final, ingrese sus datos de contacto para ver el resultado." : "The Restaurant Profit Leak Assessment: Discover exactly where your revenue is quietly draining — from prime cost waste to labor overruns and missed tax credits."}
                        </p>

                        <div className="flex justify-center animate-bounce-subtle">
                            <ChevronDown className="text-gold-500 opacity-50" size={32} />
                        </div>
                    </div>

                    {/* Trust Signals */}
                    <div className="mt-16 border-t border-white/5 bg-white/5 py-8">
                        <div className="container px-6 mx-auto">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 items-center justify-items-center opacity-60 grayscale hover:grayscale-0 transition-all duration-500">
                                {[
                                    es ? "Contadores públicos certificados" : "Licensed CPAs",
                                    es ? "Especialistas en restaurantes" : "Hospitality Specialists",
                                    es ? "Agentes inscritos" : "Enrolled Agents",
                                    es ? "Equipo en Utah" : "Utah-Based Team",
                                ].map((signal) => (
                                    <span
                                        key={signal}
                                        className="text-[10px] font-bold text-white uppercase tracking-[0.2em] text-center break-words"
                                    >
                                        {signal}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                {/* Form Section */}
                <section
                    id="assessment"
                    className="py-20 lg:py-32 -mt-16 lg:-mt-24 relative z-20"
                >
                    <div className="container px-6 mx-auto">
                        <RestaurantProfitLeakAssessment />
                    </div>
                </section>

                {/* Is This For You Section */}
                <section className="py-24 bg-white">
                    <div className="container px-6 mx-auto">
                        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
                            <div className="space-y-8">
                                <h2 className="text-4xl font-bold text-brand-900 font-heading tracking-tight uppercase">
                                    {es ? "¿Le conviene esta evaluación?" : <>Is This Assessment <br /> Right For You?</>}
                                </h2>
                                <p className="text-brand-900/60 text-lg leading-relaxed font-light italic">
                                    {es ? "Un comedor lleno no siempre se traduce en ganancias. Esta evaluación le ayuda a identificar qué costos conviene revisar." : "Most restaurant operators are exceptional at creating great food and guest experiences — but the business of restaurants can quietly erode without the right financial infrastructure."}
                                </p>
                                <div className="space-y-4">
                                    {[
                                        es ? "Su restaurante factura al menos $500,000 al año, pero el flujo de efectivo es impredecible." : "You're doing $500K+ in annual revenue but cash flow feels unpredictable.",
                                        es ? "No sabe cuánto difiere el costo real de los alimentos del costo previsto." : "You don't have a real-time view of your food cost vs. theoretical variance.",
                                        es ? "Los costos laborales aumentan y le cuesta planificar los turnos." : "Labor costs keep creeping up without a clear scheduling strategy.",
                                        es ? "No sabe si puede solicitar el crédito FICA por propinas." : "You think you might be leaving FICA Tip Credits on the table.",
                                        es ? "Quiere revisar las ganancias y pérdidas cada semana." : "You want a clear weekly financial rhythm and P&L review process.",
                                    ].map((point, i) => (
                                        <div key={i} className="flex items-start gap-4">
                                            <CheckCircle2
                                                className="text-gold-500 shrink-0 mt-1"
                                                size={20}
                                            />
                                            <p className="text-brand-900 font-medium">{point}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="relative min-h-80 sm:aspect-square bg-slate-50 rounded-[3rem] overflow-hidden shadow-2xl border-8 border-white group">
                                <div className="absolute inset-0 bg-brand-900/5 group-hover:bg-brand-900/0 transition-all" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <UtensilsCrossed
                                        size={120}
                                        className="text-brand-900/10 group-hover:scale-110 transition-transform duration-700"
                                    />
                                </div>
                                <div className="absolute bottom-5 left-4 right-4 sm:bottom-10 sm:left-10 sm:right-10 bg-white/90 backdrop-blur-md p-8 rounded-2xl border border-slate-100 shadow-xl">
                                    <p className="text-brand-900 font-black text-sm uppercase tracking-widest mb-2">
                                        {es ? "Asesoría para restaurantes" : "Expert Strategy"}
                                    </p>
                                    <p className="text-brand-900/60 text-xs italic leading-relaxed">
                                        {es ? "Para restaurantes de servicio completo, de comida rápida y grupos con varios locales." : "Built for Full-Service Restaurants, QSR Operators, and Multi-Unit Hospitality Groups."}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* What&apos;s Inside Section */}
                <section className="py-24 bg-slate-50 border-y border-slate-100">
                    <div className="container px-6 mx-auto">
                        <div className="text-center mb-20">
                            <h2 className="text-4xl font-bold text-brand-900 font-heading tracking-tight uppercase mb-4">
                                {es ? "Qué aprenderá" : "What You'll Discover"}
                            </h2>
                            <p className="text-brand-900/50 uppercase tracking-widest font-black text-[10px]">
                                {es ? "Tres aspectos que pueden reducir el margen de su restaurante." : "Three areas where restaurants quietly lose the most revenue."}
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            {[
                                {
                                    title: es ? "Alimentos y personal" : "Prime Cost Control",
                                    desc: es ? "Compare el costo de los alimentos y del personal con las ventas de su restaurante." : "Learn how to track and reduce combined food + labor cost as a percentage of revenue — the #1 metric for restaurant profitability.",
                                    icon: TrendingUp,
                                },
                                {
                                    title: es ? "Crédito FICA por propinas" : "FICA Tip Credit Recovery",
                                    desc: es ? "Revise si su restaurante cumple los requisitos del crédito fiscal por propinas de la sección 45B." : "Many restaurants fail to capture Section 45B FICA Tip Credits — worth up to $10,000/year in federal tax savings for eligible operators.",
                                    icon: ShieldCheck,
                                },
                                {
                                    title: es ? "Flujo de efectivo" : "Cash Flow Visibility",
                                    desc: es ? "Revise sus ganancias y pérdidas cada semana para detectar cambios antes del cierre mensual." : "A proven weekly financial rhythm that gives you real-time insight into your P&L, not just a monthly surprise from your accountant.",
                                    icon: CreditCard,
                                },
                            ].map((item, i) => (
                                <div
                                    key={i}
                                    className="bg-white p-10 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all group"
                                >
                                    <item.icon
                                        className="text-gold-500 mb-6 group-hover:scale-110 transition-transform"
                                        size={40}
                                    />
                                    <h3 className="text-xl font-bold text-brand-900 mb-4 uppercase tracking-tight">
                                        {item.title}
                                    </h3>
                                    <p className="text-brand-900/60 text-sm leading-relaxed font-light">{item.desc}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* FAQ Section */}
                <section className="py-24 bg-white">
                    <div className="container px-6 mx-auto max-w-4xl">
                        <h2 className="text-3xl font-bold text-brand-900 font-heading tracking-tight uppercase mb-12 text-center">
                            {es ? "Preguntas frecuentes" : "Frequently Asked Questions"}
                        </h2>
                        <div className="space-y-6">
                            {[
                                {
                                    q: es ? "¿Cuánto tiempo necesito?" : "How long does the assessment take?",
                                    a: es ? "Son siete preguntas sobre su operación. Puede responder sin consultar hojas de cálculo." : "It takes less than 5 minutes. The questions are designed to be answered from your current knowledge of your restaurant operations — no spreadsheets required.",
                                },
                                {
                                    q: es ? "¿Qué información debo compartir?" : "Is my financial data secure?",
                                    a: es ? "Indique sus datos de contacto y un rango de ingresos. No incluya números de cuenta ni datos personales de sus empleados." : "Absolutely. We use enterprise-grade encryption. Your results are only shared with our senior restaurant hospitality strategy team.",
                                },
                                {
                                    q: es ? "¿Tiene algún costo?" : "Do I have to pay for the results?",
                                    a: es ? "No. La puntuación y el análisis preliminar son gratuitos." : "No. The preliminary profit leak score and analysis are 100% free as part of our outreach to the restaurant industry.",
                                },
                            ].map((faq, i) => (
                                <div
                                    key={i}
                                    className="p-8 rounded-2xl bg-slate-50 border border-slate-100 space-y-4"
                                >
                                    <h3 className="font-bold text-brand-900 uppercase tracking-tight text-sm flex items-center gap-3">
                                        <div className="w-6 h-6 rounded-full bg-gold-500 text-brand-900 flex items-center justify-center text-[10px] font-black">
                                            {es ? "P" : "Q"}
                                        </div>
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
                        <h2 className="text-3xl md:text-4xl font-bold font-heading uppercase tracking-tighter mb-8 italic">
                            {es ? "Revise el margen de su restaurante." : <>Stop leaving your <span className="text-gold-500">margins</span> on the table.</>}
                        </h2>
                        <Button asChild unstyled><Link
                            href="#assessment"
                            className="bg-gold-500 text-brand-950 font-black px-5 sm:px-12 py-5 rounded-2xl hover:bg-white transition-all text-sm uppercase tracking-widest inline-flex items-center gap-4"
                        >
                            {es ? "Iniciar evaluación gratuita" : "Start Your Free Assessment"} <ArrowRight size={18} />
                        </Link></Button>
                        <p className="mt-6"><Link href="/industries/restaurants" className="underline underline-offset-4">{es ? "Servicios fiscales para restaurantes" : "Restaurant tax services"}</Link></p>
                    </div>
                </section>
            </div>

            <Footer />
        </main>
    );
}
