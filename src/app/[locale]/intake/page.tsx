import { StrategyIntakeForm } from "@/components/intake/StrategyIntakeForm";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { TrendingUp } from "lucide-react";

export const revalidate = 60; // Revalidate every minute

type IntakeProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: IntakeProps) {
    const es = (await params).locale === "es";
    return {
        title: es ? "Evaluación de estrategia fiscal | Union National Tax" : "Tax Savings Assessment | Union National Tax",
        robots: { index: false, follow: false },
        description: es
            ? "Describa su negocio, sus prioridades fiscales y cómo prefiere que nos comuniquemos con usted en cinco pasos."
            : "Tell us about your business, tax priorities and preferred next step in this five-step assessment.",
    };
}

export default async function IntakePage(props: IntakeProps) {
    const params = await props.params;
    const es = params.locale === "es";
    
    return (
        <main id="main-content" tabIndex={-1} className="min-h-screen bg-slate-50 relative overflow-hidden">
            <HeaderWrapper />

            {/* Background Decorative Elements */}
            <div className="absolute top-0 left-0 w-full h-[600px] bg-brand-900 pointer-events-none" />
            <div className="absolute top-40 right-[-10%] w-[50%] h-[600px] bg-gold-400/5 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute top-0 left-[-10%] w-[40%] h-[400px] bg-white/5 rounded-full blur-[100px] pointer-events-none" />

            <div className="container mx-auto px-4 pt-32 pb-20 relative z-10">
                {/* Header Text (Light on Dark for Hero effect) */}
                <div className="text-center mb-16 max-w-2xl mx-auto">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/20 border border-gold-500/30 text-gold-500 text-[10px] font-bold tracking-widest uppercase mb-6">
                        <TrendingUp className="w-3.5 h-3.5" />
                        {es ? "Consulta fiscal para empresas" : "ADVISORY-FIRST ASSESSMENT"}
                    </div>
                    <h1 className="text-4xl md:text-5xl font-bold text-white font-heading tracking-tighter leading-[1.1] mb-6">
                        {es ? <>Evalúe su <span className="text-gold-500">estrategia fiscal</span></> : <>Start Your <span className="text-gold-500">Tax Strategy</span> Assessment</>}
                    </h1>
                    <p className="text-brand-100 font-sans text-lg leading-relaxed">
                        {es ? "En cinco pasos, cuéntenos sobre su negocio y qué necesita revisar con un asesor fiscal." : "Complete this brief profile and uncover hidden tax savings that traditional accountants might miss."}
                    </p>
                </div>

                <StrategyIntakeForm />
            </div>

            <Footer />
        </main>
    );
}
