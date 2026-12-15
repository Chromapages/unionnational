"use client";

import { constructionLabel, constructionError } from "../construction/profitability-assessment/constructionLabels";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { 
    TrendingUp, 
    CheckCircle2, 
    ArrowRight, 
    ArrowLeft, 
    ShieldCheck,
    BarChart3,
    Calendar,
    Target,
    Zap,
    Briefcase
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ConstructionResults } from "./ConstructionResults";
import { useLocale } from "next-intl";
import { normalizeRevenue, type GhlPayload } from "@/lib/ghl/contract";
import { submitGhlLead } from "@/lib/ghl/submit-lead";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Alert, AlertDescription } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

const formSchema = z.object({
    revenueRange: z.enum(['Under $100K', '$100K-$500K', '$500K-$1M', '$1M-$3M', '$3M-$5M', '$5M+']),
    jobCosting: z.enum(['No, we don&apos;t track job-by-job', 'Partially / Inconsistent', 'Yes, fully automated']),
    cashFlow: z.enum(['Never / We just check bank balance', 'Monthly / Quarterly', 'Weekly / Real-time']),
    estimating: z.enum(['Guesswork / Based on intuition', 'Mostly accurate, but we miss things', 'Highly accurate / Data-driven']),
    reviews: z.enum(['Never / Only at tax time', 'Annually / Semi-annually', 'Monthly / Proactive']),
    // Contact Info
    firstName: z.string().min(2, "First name is required"),
    lastName: z.string().min(2, "Last name is required"),
    email: z.string().email("Valid business email required"),
    phone: z.string().min(10, "Valid phone required"),
    companyName: z.string().min(2, "Company name is required"),
});

type FormData = z.infer<typeof formSchema>;

const spanishPrompts = [
    "¿Cuáles son los ingresos anuales de su empresa?",
    "¿Lleva un registro de la rentabilidad de cada obra?",
    "¿Con qué frecuencia revisa su flujo de caja?",
    "¿Qué tan precisos son sus presupuestos de obra?",
    "¿Con qué frecuencia revisa sus resultados financieros?",
    "Ingrese sus datos de contacto para ver su puntuación.",
];

const STEPS = [
    { id: 'revenue', title: 'Revenue Band', description: 'What is your current annual volume?' },
    { id: 'jobCosting', title: 'Job Costing', description: 'Do you track profitability on a per-project basis?' },
    { id: 'cashFlow', title: 'Cash Flow Visibility', description: 'How often do you review your cash flow position?' },
    { id: 'estimating', title: 'Estimating Accuracy', description: 'How confident are you in your project estimates?' },
    { id: 'reviews', title: 'Financial Reviews', description: 'How often do you review your financial performance?' },
    { id: 'contact', title: 'Secure Results', description: 'Where should we send your full blueprint analysis?' },
];

export const ConstructionAssessmentForm = () => {
    const submissionId = useRef(crypto.randomUUID());
    const [step, setStep] = useState(1);
    const [direction, setDirection] = useState(0);
    const [isComplete, setIsComplete] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [finalResults, setFinalResults] = useState<{ score: number; label: string; urgency: string; highIntent: boolean } | null>(null);
    const locale = useLocale();
    const es = locale === "es";

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        trigger,
        formState: { errors, isSubmitting },
    } = useForm<FormData>({
        resolver: zodResolver(formSchema),
        mode: "onChange",
    });

    const values = watch();

    // --- Scoring Logic ---
    const calculateScore = (data: FormData) => {
        let score = 0;
        
        // Revenue
        if (data.revenueRange === '$100K-$500K') score += 5;
        else if (data.revenueRange === '$500K-$1M') score += 10;
        else if (data.revenueRange === '$1M-$3M' || data.revenueRange === '$3M-$5M' || data.revenueRange === '$5M+') score += 20;

        // Job Costing
        if (data.jobCosting === 'Partially / Inconsistent') score += 10;
        else if (data.jobCosting === 'Yes, fully automated') score += 15;

        // Cash Flow
        if (data.cashFlow === 'Monthly / Quarterly') score += 10;
        else if (data.cashFlow === 'Weekly / Real-time') score += 15;

        // Estimating
        if (data.estimating === 'Mostly accurate, but we miss things') score += 10;
        else if (data.estimating === 'Highly accurate / Data-driven') score += 15;

        // Reviews
        if (data.reviews === 'Annually / Semi-annually') score += 5;
        else if (data.reviews === 'Monthly / Proactive') score += 15;

        return score;
    };

    const advanceStep = () => {
        setDirection(1);
        setStep(s => s + 1);
    };

    const handleNext = async () => {
        let fields: (keyof FormData)[] = [];
        if (step === 1) fields = ['revenueRange'];
        if (step === 2) fields = ['jobCosting'];
        if (step === 3) fields = ['cashFlow'];
        if (step === 4) fields = ['estimating'];
        if (step === 5) fields = ['reviews'];
        
        const isValid = await trigger(fields);
        if (isValid) advanceStep();
    };

    const handleBack = () => {
        setDirection(-1);
        setStep(s => s - 1);
    };

    const onSubmit = async (data: FormData) => {
        setSubmitError(null);
        const score = calculateScore(data);
        let urgency: "IMMEDIATE" | "THIS_QUARTER" | "PLANNING_ONLY" = "PLANNING_ONLY";
        let label = "Strong Foundation";
        
        if (score < 35) {
            urgency = "IMMEDIATE";
            label = "High Risk";
        } else if (score < 60) {
            urgency = "THIS_QUARTER";
            label = "Profit Leaks Present";
        }

        const highIntent = !['Under $100K', '$100K-$500K'].includes(data.revenueRange) && score < 60;

        const payload: GhlPayload = {
            event_type: "CONSTRUCTION_ASSESSMENT_SUBMITTED",
            contact: {
                first_name: data.firstName,
                last_name: data.lastName,
                email: data.email,
                phone: data.phone,
                tags: [
                    "unt-construction-blueprint",
                    `unt-fit-score-${score >= 60 ? 'high' : score >= 35 ? 'medium' : 'low'}`
                ]
            },
            business: {
                business_name: data.companyName,
                industry: "CONSTRUCTION",
                annual_revenue_band: normalizeRevenue(data.revenueRange),
            },
            intent: {
                primary_service_interest: "CONSTRUCTION_BLUEPRINT",
                lead_magnet_type: "CONSTRUCTION_ASSESSMENT",
                urgency: urgency,
                high_intent: highIntent
            },
            results: {
                fit_score: score,
                assessment_label: label
            },
            answers: {
                job_costing: data.jobCosting,
                cash_flow: data.cashFlow,
                estimating: data.estimating,
                reviews: data.reviews,
            },
            meta: {
                version: "1.0",
                locale,
                submitted_at: new Date().toISOString(),
                source_page: "/construction-profitability-assessment",
                submission_id: submissionId.current,
            }
        };

        const result = await submitGhlLead(payload);
        if (!result.success) {
            setSubmitError(constructionError(locale, result.message));
            return;
        }

        setFinalResults({ score, label, urgency, highIntent });
        setIsComplete(true);
    };

    const slideVariants = {
        enter: (d: number) => ({ x: d > 0 ? 50 : -50, opacity: 0 }),
        center: { x: 0, opacity: 1 },
        exit: (d: number) => ({ x: d < 0 ? 50 : -50, opacity: 0 }),
    };

    if (isComplete && finalResults) {
        return <ConstructionResults {...finalResults} />;
    }

    return (
        <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-[2.5rem] shadow-[0_32px_80px_rgba(0,0,0,0.06)] border border-slate-100 overflow-hidden">
                {/* Progress Header */}
                <div className="bg-slate-50/50 border-b border-slate-100 px-4 sm:px-8 py-6">
                    <div className="flex justify-between items-center mb-4">
                        <span className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.3em]">{es ? "Paso" : "Assessment Progress: Step"} {step}/6</span>
                        <div className="flex gap-1.5">
                            {[1, 2, 3, 4, 5, 6].map(s => (
                                <div 
                                    key={s} 
                                    className={cn(
                                        "h-1.5 rounded-full transition-all duration-500",
                                        step === s ? "w-8 bg-gold-500" : (step > s ? "w-3 bg-brand-900" : "w-3 bg-slate-200")
                                    )}
                                />
                            ))}
                        </div>
                    </div>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="p-4 sm:p-8 lg:p-12">
                    <AnimatePresence mode="wait" custom={direction}>
                        <motion.div
                            key={step}
                            custom={direction}
                            variants={slideVariants}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            transition={{ duration: 0.3, ease: "easeInOut" }}
                            className="space-y-8"
                        >
                            <div className="space-y-3">
                                <h2 className="text-3xl font-bold text-brand-900 font-heading tracking-tight uppercase">
                                    {constructionLabel(locale, STEPS[step - 1].title)}
                                </h2>
                                <p className="text-brand-900/60 text-lg font-light leading-relaxed">
                                    {es ? spanishPrompts[step - 1] : STEPS[step - 1].description}
                                </p>
                            </div>

                            {/* Step 1: Revenue */}
                            {step === 1 && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {['Under $100K', '$100K-$500K', '$500K-$1M', '$1M-$3M', '$3M-$5M', '$5M+'].map((range) => (
                                        <Button unstyled
                                            key={range}
                                            type="button"
                                            aria-pressed={values.revenueRange === range}
                                            onClick={() => {
                                                setValue("revenueRange", range as FormData['revenueRange'], { shouldValidate: true });
                                                advanceStep();
                                            }}
                                            className={cn(
                                                "p-6 rounded-2xl border-2 transition-all text-left group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                values.revenueRange === range ? "border-gold-500 bg-gold-50" : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <div className="flex items-center justify-between">
                                                <span className="font-black text-brand-900 uppercase tracking-widest text-sm">{constructionLabel(locale, range)}</span>
                                                <TrendingUp className={cn("w-5 h-5", values.revenueRange === range ? "text-gold-600" : "text-slate-300")} />
                                            </div>
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 2: Job Costing */}
                            {step === 2 && (
                                <div className="space-y-3">
                                    {['No, we don&apos;t track job-by-job', 'Partially / Inconsistent', 'Yes, fully automated'].map((opt) => (
                                        <Button unstyled
                                            key={opt}
                                            type="button"
                                            aria-pressed={values.jobCosting === opt}
                                            onClick={() => {
                                                setValue("jobCosting", opt as FormData['jobCosting'], { shouldValidate: true });
                                                advanceStep();
                                            }}
                                            className={cn(
                                                "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                values.jobCosting === opt ? "border-brand-900 bg-brand-900 text-white" : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <span className="font-bold text-sm">{constructionLabel(locale, opt)}</span>
                                            <CheckCircle2 className={cn("w-6 h-6", values.jobCosting === opt ? "text-gold-500" : "text-slate-200")} />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 3: Cash Flow */}
                            {step === 3 && (
                                <div className="space-y-3">
                                    {['Never / We just check bank balance', 'Monthly / Quarterly', 'Weekly / Real-time'].map((opt) => (
                                        <Button unstyled
                                            key={opt}
                                            type="button"
                                            aria-pressed={values.cashFlow === opt}
                                            onClick={() => {
                                                setValue("cashFlow", opt as FormData['cashFlow'], { shouldValidate: true });
                                                advanceStep();
                                            }}
                                            className={cn(
                                                "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                values.cashFlow === opt ? "border-brand-900 bg-brand-900 text-white" : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <span className="font-bold text-sm">{constructionLabel(locale, opt)}</span>
                                            <Calendar className={cn("w-6 h-6", values.cashFlow === opt ? "text-gold-500" : "text-slate-200")} />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 4: Estimating */}
                            {step === 4 && (
                                <div className="space-y-3">
                                    {['Guesswork / Based on intuition', 'Mostly accurate, but we miss things', 'Highly accurate / Data-driven'].map((opt) => (
                                        <Button unstyled
                                            key={opt}
                                            type="button"
                                            aria-pressed={values.estimating === opt}
                                            onClick={() => {
                                                setValue("estimating", opt as FormData['estimating'], { shouldValidate: true });
                                                advanceStep();
                                            }}
                                            className={cn(
                                                "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                values.estimating === opt ? "border-brand-900 bg-brand-900 text-white" : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <span className="font-bold text-sm">{constructionLabel(locale, opt)}</span>
                                            <Target className={cn("w-6 h-6", values.estimating === opt ? "text-gold-500" : "text-slate-200")} />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 5: Reviews */}
                            {step === 5 && (
                                <div className="space-y-3">
                                    {['Never / Only at tax time', 'Annually / Semi-annually', 'Monthly / Proactive'].map((opt) => (
                                        <Button unstyled
                                            key={opt}
                                            type="button"
                                            aria-pressed={values.reviews === opt}
                                            onClick={() => {
                                                setValue("reviews", opt as FormData['reviews'], { shouldValidate: true });
                                                advanceStep();
                                            }}
                                            className={cn(
                                                "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                values.reviews === opt ? "border-brand-900 bg-brand-900 text-white" : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <span className="font-bold text-sm">{constructionLabel(locale, opt)}</span>
                                            <BarChart3 className={cn("w-6 h-6", values.reviews === opt ? "text-gold-500" : "text-slate-200")} />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 6: Contact Info */}
                            {step === 6 && (
                                <div className="space-y-6">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label htmlFor="construction-firstName" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Nombre" : "First Name"}</label>
                                            <Input unstyled id="construction-firstName" {...register("firstName")} className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-xl px-4 py-3 transition-all italic" placeholder={es ? "Ej. Juan" : "e.g. John"} />
                                            {errors.firstName && <p className="text-rose-700 text-xs font-bold">{es ? "Escriba su nombre." : errors.firstName.message}</p>}
                                        </div>
                                        <div className="space-y-2">
                                            <label htmlFor="construction-lastName" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Apellido" : "Last Name"}</label>
                                            <Input unstyled id="construction-lastName" {...register("lastName")} className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-xl px-4 py-3 transition-all italic" placeholder={es ? "Ej. García" : "e.g. Smith"} />
                                            {errors.lastName && <p className="text-rose-700 text-xs font-bold">{es ? "Escriba su apellido." : errors.lastName.message}</p>}
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="construction-email" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Correo de la empresa" : "Business Email"}</label>
                                        <Input unstyled id="construction-email" {...register("email")} type="email" className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-xl px-4 py-3 transition-all italic" placeholder="john@construction.com" />
                                        {errors.email && <p className="text-rose-700 text-xs font-bold">{es ? "Escriba un correo válido." : errors.email.message}</p>}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label htmlFor="construction-phone" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Teléfono" : "Direct Phone"}</label>
                                            <Input unstyled id="construction-phone" {...register("phone")} className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-xl px-4 py-3 transition-all italic" placeholder="(555) 000-0000" />
                                            {errors.phone && <p className="text-rose-700 text-xs font-bold">{es ? "Escriba un teléfono de al menos 10 dígitos." : errors.phone.message}</p>}
                                        </div>
                                        <div className="space-y-2">
                                            <label htmlFor="construction-companyName" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Nombre de la empresa" : "Company Name"}</label>
                                            <Input unstyled id="construction-companyName" {...register("companyName")} className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-xl px-4 py-3 transition-all italic font-bold" placeholder="Smith Builders LLC" />
                                            {errors.companyName && <p className="text-rose-700 text-xs font-bold">{es ? "Escriba el nombre de la empresa." : errors.companyName.message}</p>}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>

                    {submitError && <Alert variant="destructive" className="mt-8"><AlertDescription>{submitError}</AlertDescription></Alert>}

                    {/* Controls */}
                    <div className="flex flex-wrap justify-between gap-4 items-center mt-12 pt-8 border-t border-slate-100">
                        {step > 1 ? (
                            <Button unstyled
                                type="button" 
                                onClick={handleBack}
                                className="flex items-center gap-2 text-slate-600 font-bold hover:text-brand-900 transition-colors uppercase tracking-[0.2em] text-[10px]"
                            >
                                <ArrowLeft className="w-4 h-4" /> {es ? "Atrás" : "Back"}
                            </Button>
                        ) : (
                            <div className="text-slate-600 uppercase tracking-[0.2em] text-[10px] font-bold italic flex items-center gap-2">
                                <Briefcase size={14} /> {es ? "Construcción" : "Construction Specialization"}
                            </div>
                        )}

                        {step < 6 ? (
                            <Button unstyled
                                type="button" 
                                onClick={handleNext}
                                className="bg-brand-900 text-white font-black px-8 py-4 rounded-xl flex items-center gap-3 hover:bg-gold-500 hover:text-brand-900 transition-all text-xs uppercase tracking-widest shadow-lg shadow-brand-900/10 group"
                            >
                                {es ? "Continuar" : "Continue"} <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                            </Button>
                        ) : (
                            <Button unstyled
                                type="submit"
                                disabled={isSubmitting}
                                aria-label={isSubmitting ? (locale === "es" ? "Enviando…" : "Submitting…") : undefined}
                                className="bg-brand-900 text-white font-black px-4 sm:px-10 py-4 rounded-xl flex items-center gap-3 hover:bg-gold-500 hover:text-brand-900 transition-all text-xs uppercase tracking-widest shadow-xl shadow-brand-900/20 disabled:opacity-50 motion-safe:enabled:animate-pulse"
                            >
                                {isSubmitting ? <Spinner className="size-5" /> : submitError ? (es ? "Reintentar" : "Retry Submission") : (es ? "Ver resultados" : "Unlock Blueprint")}
                            </Button>
                        )}
                    </div>
                </form>
            </div>

            {/* Verification Footer */}
            <div className="mt-12 flex justify-center items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                    <ShieldCheck size={16} className="text-gold-600" /> {es ? "Transmisión cifrada" : "Secure Encryption"}
                </div>
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                    <Zap size={16} className="text-gold-600" /> {es ? "Análisis inmediato" : "Instant Analysis"}
                </div>
            </div>
        </div>
    );
};
