"use client";

import { motion } from "framer-motion";
import {
    CheckCircle2,
    ArrowRight,
    Calendar,
    TrendingDown,
    Zap,
    ShieldAlert,
    BarChart3,
    UtensilsCrossed,
    Users,
    DollarSign,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/Alert";

interface RestaurantAssessmentResultsProps {
    score: number;
    label: string;
    locale?: string;
    urgency: string;
    highIntent: boolean;
}

export const RestaurantAssessmentResults = ({
    score,
    label,
    locale = "en",
    highIntent,
}: RestaurantAssessmentResultsProps) => {
    const router = useRouter();
    const es = locale === "es";

    const getScoreColor = () => {
        if (score < 10) return "text-rose-500";
        if (score < 18) return "text-gold-500";
        return "text-emerald-500";
    };


    const getScoreMeaning = () => {
        if (score < 10)
            return es ? "Revise cuanto antes los costos de alimentos y personal, las horas extra y los créditos fiscales que podría aprovechar." : "Critical: Your restaurant is likely losing significant revenue to untracked prime costs, labor overruns, and missed tax credits. Immediate intervention is required to stop the bleeding.";
        if (score < 18)
            return es ? "Conviene revisar el costo por plato, los turnos y los estados de resultados de cada semana para proteger sus márgenes." : "Needs Work: Your operations have a solid base, but gaps in food cost discipline, scheduling, or weekly financial rhythm are quietly eroding your margins.";
        return es ? "Sus respuestas indican que lleva un buen control de los costos. Revise si puede aprovechar el crédito FICA por propinas." : "Strong Foundation: You have strong operational discipline. Now is the time to optimize for tax efficiency, FICA tip credits, and scale your restaurant wealth through proactive strategy.";
    };

    const profitLeaks = [
        {
            icon: UtensilsCrossed,
            leak: es ? "Crédito FICA por propinas de la sección 45B sin solicitar" : "Uncaptured FICA Tip Credits (Section 45B) — up to $10,000/yr",
        },
        {
            icon: DollarSign,
            leak: es ? "Diferencias entre el costo real y el previsto de cada plato" : "Food cost variance without recipe plate costing",
        },
        {
            icon: Users,
            leak: es ? "Horas extra por falta de planificación de los turnos" : "Labor overtime from unoptimized scheduling",
        },
        {
            icon: TrendingDown,
            leak: es ? "Precios del menú que no reflejan el costo de los ingredientes" : "Menu prices not indexed to food cost changes",
        },
        {
            icon: BarChart3,
            leak: es ? "Falta de reservas o crédito para la temporada baja" : "Missing emergency fund or credit line for seasonal troughs",
        },
    ];

    const bookingUrl = process.env.NEXT_PUBLIC_BOOKING_URL || (es ? "/es/restaurants/booking" : "/restaurants/booking");

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-4xl mx-auto space-y-8"
        >
            {/* Score Header */}
            <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-3xl overflow-hidden text-center p-5 sm:p-12 lg:p-20">
                <div className="space-y-6">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-50 text-[10px] font-black uppercase tracking-[0.2em] text-slate-600 mb-4">
                        <Zap size={14} className="text-gold-500" /> {es ? "Evaluación completada" : "Assessment Finalized"}
                    </div>

                    <div className="relative inline-block">
                        <div
                            className={`text-8xl md:text-9xl font-black font-heading ${getScoreColor()} tracking-tighter`}
                        >
                            {score}
                        </div>
                        <div className="absolute -top-4 -right-8 bg-brand-900 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest">
                            {es ? "Puntos / 28" : "Score / 28"}
                        </div>
                    </div>

                    <div className="space-y-4">
                        <h2
                            className={`text-3xl md:text-4xl font-bold uppercase tracking-tight font-heading ${getScoreColor()}`}
                        >
                            {es ? (score < 10 ? "Situación crítica" : score < 18 ? "Necesita mejorar" : "Base sólida") : label}
                        </h2>
                        <p className="text-brand-900/60 text-lg max-w-2xl mx-auto leading-relaxed italic">
                            &quot;{getScoreMeaning()}&quot;
                        </p>
                    </div>

                    {highIntent && (
                        <Alert variant="warning" role={undefined} className="mx-auto mt-8 max-w-xl text-left">
                            <ShieldAlert aria-hidden="true" />
                            <AlertTitle>{es ? "Prioridad alta" : "High Priority Vulnerability"}</AlertTitle>
                            <AlertDescription>{es ? "Por su nivel de ingresos y la información que le falta, conviene revisar el riesgo de perder margen o pagar impuestos de más." : "Your revenue scale combined with current visibility gaps creates a high risk for profit loss and tax overpayment."}</AlertDescription>
                        </Alert>
                    )}
                </div>

                <div className="mt-16 flex flex-col sm:flex-row gap-4 justify-center">
                    <Button unstyled type="submit"
                        onClick={() => window.open(bookingUrl, "_blank")}
                        className="bg-brand-900 text-white font-black px-4 sm:px-10 py-5 rounded-2xl flex items-center justify-center gap-4 hover:bg-gold-500 hover:text-brand-900 transition-all text-sm uppercase tracking-widest shadow-2xl shadow-brand-900/20 group"
                    >
                        {es ? "Reservar una consulta" : "Book Strategy Call Now"}
                        <Calendar className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                    </Button>
                    <Button unstyled type="submit"
                        onClick={() => router.push(es ? "/es/fractional-cfo" : "/fractional-cfo")}
                        className="bg-white border-2 border-slate-100 text-brand-900 font-black px-4 sm:px-10 py-5 rounded-2xl flex items-center justify-center gap-4 hover:border-gold-500 transition-all text-sm uppercase tracking-widest group"
                    >
                        {es ? "Servicios de dirección financiera" : "Explore CFO Services"} <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </Button>
                </div>
            </div>

            {/* Profit Leaks Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-brand-950 rounded-[2rem] p-5 sm:p-10 text-white relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-gold-500/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl group-hover:bg-gold-500/10 transition-colors" />
                    <h3 className="text-xl font-bold font-heading uppercase tracking-widest text-gold-500 mb-8 flex items-center gap-3">
                        <TrendingDown className="w-6 h-6" /> {es ? "Dónde se pierde margen" : "Common Restaurant Profit Leaks"}
                    </h3>
                    <div className="space-y-4">
                        {profitLeaks.map((leak, i) => (
                            <div
                                key={i}
                                className="flex items-start gap-4 p-4 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors"
                            >
                                <div className="w-8 h-8 rounded-lg bg-gold-500/20 flex items-center justify-center text-gold-500 shrink-0">
                                    <leak.icon className="w-4 h-4" />
                                </div>
                                <p className="text-sm font-medium text-slate-300 leading-snug">{leak.leak}</p>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="bg-white rounded-[2rem] border border-slate-100 p-5 sm:p-10 flex flex-col justify-between">
                    <div className="space-y-6">
                        <h3 className="text-xl font-bold font-heading uppercase tracking-widest text-brand-900 flex items-center gap-3">
                            <BarChart3 className="w-6 h-6 text-gold-500" /> {es ? "Próximos pasos" : "Next Strategic Steps"}
                        </h3>
                        <p className="text-brand-900/60 text-sm leading-relaxed italic">
                            {es ? "Revise en conjunto los costos de alimentos y personal. Compruebe también si su restaurante cumple los requisitos del crédito fiscal por propinas." : "Your assessment results suggest you may be leaving 15%–25% of your potential profit on the table through unchecked prime costs, labor overruns, and missed FICA tip credits."}
                        </p>
                        <div className="space-y-3">
                            {[
                                es ? "Comparar el costo real de los alimentos con el previsto" : "Audit food cost vs. theoretical variance",
                                es ? "Verificar si le corresponde el crédito FICA por propinas" : "Capture Section 45B FICA Tip Credits",
                                es ? "Revisar las ganancias y pérdidas cada semana" : "Build a weekly P&L rhythm",
                                es ? "Planificar turnos con un responsable a cargo" : "Implement manager-on-duty scheduling",
                            ].map((step, i) => (
                                <div
                                    key={i}
                                    className="flex items-center gap-3 text-brand-900 font-bold text-xs uppercase tracking-widest"
                                >
                                    <CheckCircle2 className="text-emerald-500" size={18} /> {step}
                                </div>
                            ))}
                        </div>
                    </div>

                    <Button unstyled type="submit"
                        onClick={() => window.open(bookingUrl, "_blank")}
                        className="mt-10 w-full py-4 border-2 border-brand-900 rounded-xl text-brand-900 font-black text-xs uppercase tracking-[0.2em] hover:bg-brand-900 hover:text-white transition-all flex items-center justify-center gap-3"
                    >
                        {es ? "Programar una consulta" : "Schedule Strategy Session"} <ArrowRight size={16} />
                    </Button>
                </div>
            </div>

            {/* Final Reassurance */}
            <p className="text-center text-[10px] font-black text-slate-600 uppercase tracking-[0.3em] py-8">
                {es ? "Union National Tax · Restaurantes" : "Union National Tax — Restaurant Hospitality Division"}
            </p>
        </motion.div>
    );
};
