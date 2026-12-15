"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion, AnimatePresence } from "framer-motion";
import {
    LayoutDashboard,
    UtensilsCrossed,
    Users,
    DollarSign,
    Calendar,
    CreditCard,
    ShieldCheck,
    CheckCircle2,
    ArrowRight,
    ArrowLeft,
    TrendingUp,
    Briefcase
} from "lucide-react";
import { cn } from "@/lib/utils";
import { RestaurantAssessmentResults } from "./RestaurantAssessmentResults";
import { useLocale } from "next-intl";
import { normalizeRevenue, type GhlPayload } from "@/lib/ghl/contract";
import { submitGhlLead } from "@/lib/ghl/submit-lead";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Alert, AlertDescription } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

const formSchema = z.object({
    primeCost: z.enum(["Never", "Occasionally", "Weekly"]),
    foodCost: z.enum(["Guesswork", "Partial costing", "Full plate costing"]),
    laborBurden: z.enum(["Over 35%", "30–35%", "Under 30%"]),
    menuPricing: z.enum(["Never", "Over 12 months ago", "6–12 months ago", "Within 6 months"]),
    financialRhythm: z.enum(["Never", "Monthly", "1–2 weeks", "Within days"]),
    cashFlow: z.enum(["Blind", "Reactive", "Real-time"]),
    taxCompliance: z.enum(["No", "Partially", "Yes, fully"]),
    revenueRange: z.enum(["Under $100K", "$100K-$500K", "$500K-$1M", "$1M-$3M", "$3M-$5M", "$5M+"]),
    // Contact Info
    firstName: z.string().min(2, "First name is required"),
    lastName: z.string().min(2, "Last name is required"),
    email: z.string().email("Valid business email required"),
    phone: z.string().min(10, "Valid phone required"),
    companyName: z.string().min(2, "Company name is required"),
});

type FormData = z.infer<typeof formSchema>;

// Display labels only. Scoring and CRM delivery keep the original option values.
const spanishLabels: Record<string, string> = {
    Never: "Nunca", Occasionally: "De vez en cuando", Weekly: "Cada semana",
    Guesswork: "Lo calculo a ojo", "Partial costing": "Calculo una parte de los costos", "Full plate costing": "Calculo el costo completo de cada plato",
    "Over 35%": "Más del 35 %", "30–35%": "Del 30 al 35 %", "Under 30%": "Menos del 30 %",
    "Over 12 months ago": "Hace más de un año", "6–12 months ago": "Hace entre 6 y 12 meses", "Within 6 months": "En los últimos 6 meses",
    Monthly: "Cada mes", "1–2 weeks": "De una a dos semanas", "Within days": "En pocos días",
    Blind: "No tengo datos", Reactive: "Solo lo reviso cuando hay un problema", "Real-time": "Tengo datos en tiempo real",
    No: "No", Partially: "En parte", "Yes, fully": "Sí, en su totalidad",
    "Under $100K": "Menos de $100,000", "$100K-$500K": "$100,000 a $500,000", "$500K-$1M": "$500,000 a $1 millón",
    "$1M-$3M": "$1 a $3 millones", "$3M-$5M": "$3 a $5 millones", "$5M+": "$5 millones o más",
};

const getSteps = (es: boolean) => [
    { id: "primeCost", title: es ? "Costos principales" : "Prime Cost Visibility", description: es ? "¿Calcula qué porcentaje de los ingresos se destina a alimentos y personal en conjunto?" : "Do you track combined Food + Labor cost as a percentage of revenue?", icon: LayoutDashboard },
    { id: "foodCost", title: es ? "Costo de los alimentos" : "Food Cost Discipline", description: es ? "¿Cómo compara el costo real de los alimentos con el costo previsto según sus recetas?" : "How do you currently monitor food cost vs. theoretical?", icon: UtensilsCrossed },
    { id: "laborBurden", title: es ? "Costo de personal" : "Labor Burden", description: es ? "¿Qué porcentaje de sus ingresos destina al personal?" : "What is your current labor cost percentage?", icon: Users },
    { id: "menuPricing", title: es ? "Precios del menú" : "Menu Pricing", description: es ? "¿Cuándo subió por última vez los precios del menú?" : "When did you last raise menu prices?", icon: DollarSign },
    { id: "financialRhythm", title: es ? "Resultados semanales" : "Financial Rhythm", description: es ? "¿Cuánto tarda en recibir su estado semanal de ganancias y pérdidas?" : "How quickly do you see your weekly P&L?", icon: Calendar },
    { id: "cashFlow", title: es ? "Flujo de efectivo" : "Cash Flow Visibility", description: es ? "¿Cuánta información tiene sobre el flujo de efectivo de su restaurante?" : "How would you describe your cash flow visibility?", icon: CreditCard },
    { id: "taxCompliance", title: es ? "Crédito por propinas" : "Tax & Compliance", description: es ? "¿Aprovecha el crédito fiscal FICA por propinas de la sección 45B?" : "Are you capturing the FICA Tip Credit (Section 45B)?", icon: ShieldCheck },
    { id: "contact", title: es ? "Sus resultados" : "Secure Results", description: es ? "Indique el rango de ingresos y sus datos de contacto para ver el resultado." : "Where should we send your full analysis?", icon: CheckCircle2 },
];

export const RestaurantProfitLeakAssessment = () => {
    const locale = useLocale();
    const es = locale === "es";
    const steps = getSteps(es);
    const display = (value: string) => es ? spanishLabels[value] ?? value : value;
    const submissionId = useRef(crypto.randomUUID());
    const [step, setStep] = useState(1);
    const [direction, setDirection] = useState(0);
    const [isComplete, setIsComplete] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [finalResults, setFinalResults] = useState<{
        score: number;
        label: string;
        urgency: string;
        highIntent: boolean;
    } | null>(null);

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

    const calculateScore = (data: FormData) => {
        let score = 0;

        // Prime Cost
        if (data.primeCost === "Occasionally") score += 2;
        else if (data.primeCost === "Weekly") score += 4;

        // Food Cost
        if (data.foodCost === "Partial costing") score += 2;
        else if (data.foodCost === "Full plate costing") score += 4;

        // Labor Burden
        if (data.laborBurden === "30–35%") score += 2;
        else if (data.laborBurden === "Under 30%") score += 4;

        // Menu Pricing
        if (data.menuPricing === "6–12 months ago") score += 2;
        else if (data.menuPricing === "Within 6 months") score += 4;
        else if (data.menuPricing === "Over 12 months ago") score += 1;

        // Financial Rhythm
        if (data.financialRhythm === "1–2 weeks") score += 2;
        else if (data.financialRhythm === "Within days") score += 4;
        else if (data.financialRhythm === "Monthly") score += 1;

        // Cash Flow
        if (data.cashFlow === "Reactive") score += 2;
        else if (data.cashFlow === "Real-time") score += 4;

        // Tax Compliance
        if (data.taxCompliance === "Partially") score += 2;
        else if (data.taxCompliance === "Yes, fully") score += 4;

        return score;
    };

    const handleNext = async () => {
        let fields: (keyof FormData)[] = [];
        if (step === 1) fields = ["primeCost"];
        if (step === 2) fields = ["foodCost"];
        if (step === 3) fields = ["laborBurden"];
        if (step === 4) fields = ["menuPricing"];
        if (step === 5) fields = ["financialRhythm"];
        if (step === 6) fields = ["cashFlow"];
        if (step === 7) fields = ["taxCompliance"];

        const isValid = await trigger(fields);
        if (isValid) {
            setDirection(1);
            setStep((s) => s + 1);
        }
    };

    const handleBack = () => {
        setDirection(-1);
        setStep((s) => s - 1);
    };

    const onSubmit = async (data: FormData) => {
        setSubmitError(null);
        const score = calculateScore(data);
        let urgency: "PLANNING_ONLY" | "IMMEDIATE" | "THIS_QUARTER" = "PLANNING_ONLY";
        let label = "Strong Foundation";

        if (score < 10) {
            urgency = "IMMEDIATE";
            label = "Critical";
        } else if (score < 18) {
            urgency = "THIS_QUARTER";
            label = "Needs Work";
        }

        const highIntent =
            !["Under $100K", "$100K-$500K"].includes(data.revenueRange) && score < 18;

        const payload: GhlPayload = {
            event_type: "RESTAURANT_PROFIT_LEAK_ASSESSMENT_SUBMITTED",
            contact: {
                first_name: data.firstName,
                last_name: data.lastName,
                email: data.email,
                phone: data.phone,
                tags: [
                    "unt-restaurant-pla",
                    `unt-fit-score-${score >= 18 ? "high" : score >= 10 ? "medium" : "low"}`,
                ],
            },
            business: {
                business_name: data.companyName,
                industry: "HOSPITALITY",
                annual_revenue_band: normalizeRevenue(data.revenueRange),
                revenue_range_label: data.revenueRange,
            },
            intent: {
                primary_service_interest: "RESTAURANT_CFO_PARTNERSHIP",
                lead_magnet_type: "RESTAURANT_PROFIT_LEAK_ASSESSMENT",
                urgency: urgency,
                high_intent: highIntent,
            },
            results: {
                fit_score: score,
                assessment_label: label,
            },
            answers: {
                prime_cost: data.primeCost,
                food_cost: data.foodCost,
                labor_burden: data.laborBurden,
                menu_pricing: data.menuPricing,
                financial_rhythm: data.financialRhythm,
                cash_flow: data.cashFlow,
                tax_compliance: data.taxCompliance,
            },
            meta: {
                version: "1.0",
                submitted_at: new Date().toISOString(),
                source_page: "/restaurants/profit-leak-assessment",
                locale,
                submission_id: submissionId.current,
            },
        };

        const result = await submitGhlLead(payload);
        if (result.success) {
            setFinalResults({ score, label, urgency, highIntent });
            setIsComplete(true);
        } else if (!es) setSubmitError(result.message);
        else if (result.message.startsWith("Too many attempts")) setSubmitError("Demasiados intentos. Espere un minuto y vuelva a intentarlo.");
        else if (result.message.startsWith("Please review")) setSubmitError("Revise sus respuestas y vuelva a intentarlo.");
        else setSubmitError("No pudimos enviar la evaluación. Se conservan sus respuestas. Vuelva a intentarlo.");
    };

    const slideVariants = {
        enter: (d: number) => ({ x: d > 0 ? 50 : -50, opacity: 0 }),
        center: { x: 0, opacity: 1 },
        exit: (d: number) => ({ x: d < 0 ? 50 : -50, opacity: 0 }),
    };

    if (isComplete && finalResults) {
        return <RestaurantAssessmentResults {...finalResults} locale={locale} />;
    }

    const currentStepConfig = steps[step - 1];
    const StepIcon = currentStepConfig?.icon ?? CheckCircle2;

    return (
        <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-[2.5rem] shadow-[0_32px_80px_rgba(0,0,0,0.06)] border border-slate-100 overflow-hidden">
                {/* Progress Header */}
                <div className="bg-slate-50/50 border-b border-slate-100 px-8 py-6">
                    <div className="flex flex-wrap gap-4 justify-between items-center mb-4">
                        <span className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.3em]">
                            {es ? "Paso" : "Assessment Progress: Step"} {step}/{steps.length}
                        </span>
                        <div className="flex gap-1.5">
                            {steps.map((_, i) => (
                                <div
                                    key={i}
                                    className={cn(
                                        "h-1.5 rounded-full transition-all duration-500",
                                        step === i + 1
                                            ? "w-8 bg-gold-500"
                                            : step > i + 1
                                            ? "w-3 bg-brand-900"
                                            : "w-3 bg-slate-200"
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
                            <div className="flex items-center gap-4 mb-2">
                                <div className="w-12 h-12 rounded-xl bg-brand-900 flex items-center justify-center">
                                    <StepIcon className="w-6 h-6 text-gold-500" />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-black text-gold-600 uppercase tracking-[0.3em]">
                                        {es ? "Rentabilidad del restaurante" : "Restaurant Profit Leak Assessment"}
                                    </p>
                                    <h2 className="text-xl sm:text-3xl font-bold text-brand-900 font-heading tracking-tight uppercase">
                                        {currentStepConfig?.title}
                                    </h2>
                                </div>
                            </div>
                            <p className="text-brand-900/60 text-lg font-light leading-relaxed">
                                {currentStepConfig?.description}
                            </p>

                            {/* Step 1: Prime Cost */}
                            {step === 1 && (
                                <div className="space-y-3">
                                    {["Never", "Occasionally", "Weekly"].map((opt) => (
                                        <Button unstyled
                                            key={opt}
                                            type="button"
                                            onClick={() => {
                                                setValue("primeCost", opt as FormData["primeCost"]);
                                                handleNext();
                                            }}
                                            className={cn(
                                                "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group",
                                                values.primeCost === opt
                                                    ? "border-brand-900 bg-brand-900 text-white"
                                                    : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <span className="font-bold text-sm">{display(opt)}</span>
                                            <CheckCircle2
                                                className={cn(
                                                    "w-6 h-6",
                                                    values.primeCost === opt ? "text-gold-500" : "text-slate-200"
                                                )}
                                            />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 2: Food Cost */}
                            {step === 2 && (
                                <div className="space-y-3">
                                    {["Guesswork", "Partial costing", "Full plate costing"].map((opt) => (
                                        <Button unstyled
                                            key={opt}
                                            type="button"
                                            onClick={() => {
                                                setValue("foodCost", opt as FormData["foodCost"]);
                                                handleNext();
                                            }}
                                            className={cn(
                                                "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group",
                                                values.foodCost === opt
                                                    ? "border-brand-900 bg-brand-900 text-white"
                                                    : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <span className="font-bold text-sm">{display(opt)}</span>
                                            <CheckCircle2
                                                className={cn(
                                                    "w-6 h-6",
                                                    values.foodCost === opt ? "text-gold-500" : "text-slate-200"
                                                )}
                                            />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 3: Labor Burden */}
                            {step === 3 && (
                                <div className="space-y-3">
                                    {["Over 35%", "30–35%", "Under 30%"].map((opt) => (
                                        <Button unstyled
                                            key={opt}
                                            type="button"
                                            onClick={() => {
                                                setValue("laborBurden", opt as FormData["laborBurden"]);
                                                handleNext();
                                            }}
                                            className={cn(
                                                "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group",
                                                values.laborBurden === opt
                                                    ? "border-brand-900 bg-brand-900 text-white"
                                                    : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <span className="font-bold text-sm">{display(opt)}</span>
                                            <Users
                                                className={cn(
                                                    "w-6 h-6",
                                                    values.laborBurden === opt ? "text-gold-500" : "text-slate-200"
                                                )}
                                            />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 4: Menu Pricing */}
                            {step === 4 && (
                                <div className="space-y-3">
                                    {["Never", "Over 12 months ago", "6–12 months ago", "Within 6 months"].map(
                                        (opt) => (
                                            <Button unstyled
                                                key={opt}
                                                type="button"
                                                onClick={() => {
                                                    setValue("menuPricing", opt as FormData["menuPricing"]);
                                                    handleNext();
                                                }}
                                                className={cn(
                                                    "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group",
                                                    values.menuPricing === opt
                                                        ? "border-brand-900 bg-brand-900 text-white"
                                                        : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                                )}
                                            >
                                                <span className="font-bold text-sm">{display(opt)}</span>
                                                <DollarSign
                                                    className={cn(
                                                        "w-6 h-6",
                                                        values.menuPricing === opt ? "text-gold-500" : "text-slate-200"
                                                    )}
                                                />
                                            </Button>
                                        )
                                    )}
                                </div>
                            )}

                            {/* Step 5: Financial Rhythm */}
                            {step === 5 && (
                                <div className="space-y-3">
                                    {["Never", "Monthly", "1–2 weeks", "Within days"].map((opt) => (
                                        <Button unstyled
                                            key={opt}
                                            type="button"
                                            onClick={() => {
                                                setValue("financialRhythm", opt as FormData["financialRhythm"]);
                                                handleNext();
                                            }}
                                            className={cn(
                                                "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group",
                                                values.financialRhythm === opt
                                                    ? "border-brand-900 bg-brand-900 text-white"
                                                    : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <span className="font-bold text-sm">{display(opt)}</span>
                                            <Calendar
                                                className={cn(
                                                    "w-6 h-6",
                                                    values.financialRhythm === opt ? "text-gold-500" : "text-slate-200"
                                                )}
                                            />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 6: Cash Flow */}
                            {step === 6 && (
                                <div className="space-y-3">
                                    {["Blind", "Reactive", "Real-time"].map((opt) => (
                                        <Button unstyled
                                            key={opt}
                                            type="button"
                                            onClick={() => {
                                                setValue("cashFlow", opt as FormData["cashFlow"]);
                                                handleNext();
                                            }}
                                            className={cn(
                                                "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group",
                                                values.cashFlow === opt
                                                    ? "border-brand-900 bg-brand-900 text-white"
                                                    : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <span className="font-bold text-sm">{display(opt)}</span>
                                            <CreditCard
                                                className={cn(
                                                    "w-6 h-6",
                                                    values.cashFlow === opt ? "text-gold-500" : "text-slate-200"
                                                )}
                                            />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 7: Tax & Compliance */}
                            {step === 7 && (
                                <div className="space-y-3">
                                    {["No", "Partially", "Yes, fully"].map((opt) => (
                                        <Button unstyled
                                            key={opt}
                                            type="button"
                                            onClick={() => {
                                                setValue("taxCompliance", opt as FormData["taxCompliance"]);
                                                handleNext();
                                            }}
                                            className={cn(
                                                "w-full p-6 rounded-2xl border-2 transition-all text-left flex items-center justify-between group",
                                                values.taxCompliance === opt
                                                    ? "border-brand-900 bg-brand-900 text-white"
                                                    : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                            )}
                                        >
                                            <span className="font-bold text-sm">{display(opt)}</span>
                                            <ShieldCheck
                                                className={cn(
                                                    "w-6 h-6",
                                                    values.taxCompliance === opt ? "text-gold-500" : "text-slate-200"
                                                )}
                                            />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Step 8: Contact Info */}
                            {step === 8 && (
                                <div className="space-y-6">
                                    {/* Revenue Range */}
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">
                                            {es ? "Ingresos anuales" : "Annual Revenue"}
                                        </label>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            {["Under $100K", "$100K-$500K", "$500K-$1M", "$1M-$3M", "$3M-$5M", "$5M+"].map((range) => (
                                                <Button unstyled
                                                    key={range}
                                                    type="button"
                                                    onClick={() =>
                                                        setValue("revenueRange", range as FormData["revenueRange"], { shouldValidate: true })
                                                    }
                                                    className={cn(
                                                        "p-4 rounded-xl border-2 transition-all text-center",
                                                        values.revenueRange === range
                                                            ? "border-gold-500 bg-gold-50"
                                                            : "border-slate-50 bg-slate-50 hover:border-gold-200"
                                                    )}
                                                >
                                                    <TrendingUp
                                                        className={cn(
                                                            "w-5 h-5 mx-auto mb-2",
                                                            values.revenueRange === range
                                                                ? "text-gold-600"
                                                                : "text-slate-300"
                                                        )}
                                                    />
                                                    <span className="font-black text-brand-900 uppercase tracking-widest text-xs">
                                                        {display(range)}
                                                    </span>
                                                </Button>
                                            ))}
                                        </div>
                                        {errors.revenueRange && <p role="alert" className="text-sm text-rose-700">{es ? "Seleccione un rango de ingresos." : "Select a revenue range."}</p>}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label htmlFor="restaurant-firstName" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">
                                                {es ? "Nombre" : "First Name"}
                                            </label>
                                            <Input unstyled id="restaurant-firstName" aria-invalid={Boolean(errors.firstName)} aria-describedby={errors.firstName ? "restaurant-firstName-error" : undefined}
                                                {...register("firstName")}
                                                className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-xl px-4 py-3 transition-all italic"
                                                placeholder={es ? "Ej. María" : "e.g. Maria"}
                                            />
                                            {errors.firstName && (
                                                <p id="restaurant-firstName-error" role="alert" className="text-rose-700 text-xs font-bold">
                                                    {es ? "Ingrese su nombre (al menos dos caracteres)." : errors.firstName.message}
                                                </p>
                                            )}
                                        </div>
                                        <div className="space-y-2">
                                            <label htmlFor="restaurant-lastName" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">
                                                {es ? "Apellido" : "Last Name"}
                                            </label>
                                            <Input unstyled id="restaurant-lastName" aria-invalid={Boolean(errors.lastName)} aria-describedby={errors.lastName ? "restaurant-lastName-error" : undefined}
                                                {...register("lastName")}
                                                className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-xl px-4 py-3 transition-all italic"
                                                placeholder={es ? "Ej. Russo" : "e.g. Russo"}
                                            />
                                            {errors.lastName && (
                                                <p id="restaurant-lastName-error" role="alert" className="text-rose-700 text-xs font-bold">
                                                    {es ? "Ingrese su apellido (al menos dos caracteres)." : errors.lastName.message}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="restaurant-email" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">
                                            {es ? "Correo de la empresa" : "Business Email"}
                                        </label>
                                        <Input unstyled id="restaurant-email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "restaurant-email-error" : undefined}
                                            {...register("email")}
                                            type="email"
                                            className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-xl px-4 py-3 transition-all italic"
                                            placeholder="maria@bellaitalia.com"
                                        />
                                        {errors.email && (
                                            <p id="restaurant-email-error" role="alert" className="text-rose-700 text-xs font-bold">
                                                {es ? "Ingrese un correo válido." : errors.email.message}
                                            </p>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label htmlFor="restaurant-phone" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">
                                                {es ? "Teléfono directo" : "Direct Phone"}
                                            </label>
                                            <Input unstyled id="restaurant-phone" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "restaurant-phone-error" : undefined}
                                                {...register("phone")}
                                                className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-xl px-4 py-3 transition-all italic"
                                                placeholder="(555) 000-0000"
                                            />
                                            {errors.phone && (
                                                <p id="restaurant-phone-error" role="alert" className="text-rose-700 text-xs font-bold">
                                                    {es ? "Ingrese un teléfono de al menos 10 dígitos." : errors.phone.message}
                                                </p>
                                            )}
                                        </div>
                                        <div className="space-y-2">
                                            <label htmlFor="restaurant-companyName" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">
                                                {es ? "Nombre del restaurante" : "Restaurant Name"}
                                            </label>
                                            <Input unstyled id="restaurant-companyName" aria-invalid={Boolean(errors.companyName)} aria-describedby={errors.companyName ? "restaurant-companyName-error" : undefined}
                                                {...register("companyName")}
                                                className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-xl px-4 py-3 transition-all italic font-bold"
                                                placeholder="Bella Italia Ristorante"
                                            />
                                            {errors.companyName && (
                                                <p id="restaurant-companyName-error" role="alert" className="text-rose-700 text-xs font-bold">
                                                    {es ? "Ingrese el nombre del restaurante." : errors.companyName.message}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>

                    {/* Controls */}
                    {submitError && <Alert variant="destructive" className="mt-6"><AlertDescription>{submitError}</AlertDescription></Alert>}
                    <div className="flex flex-wrap gap-4 justify-between items-center mt-12 pt-8 border-t border-slate-100">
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
                                <Briefcase size={14} /> {es ? "Restaurantes" : "Hospitality Specialization"}
                            </div>
                        )}

                        {step < 8 ? (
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
                                className="bg-brand-900 text-white font-black px-5 sm:px-10 py-4 rounded-xl flex items-center gap-3 hover:bg-gold-500 hover:text-brand-900 transition-all text-xs uppercase tracking-widest shadow-xl shadow-brand-900/20 disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <Spinner className="size-5" />
                                ) : (
                                    submitError ? (es ? "Volver a intentar" : "Retry Submission") : (es ? "Ver mi análisis" : "Unlock Your Analysis")
                                )}
                            </Button>
                        )}
                    </div>
                </form>
            </div>

            {/* Verification Footer */}
            <div className="mt-12 flex flex-wrap justify-center items-center gap-5">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                    <ShieldCheck size={16} className="text-gold-600" /> {es ? "Datos cifrados" : "Secure Encryption"}
                </div>
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                    <TrendingUp size={16} className="text-gold-600" /> {es ? "Análisis inmediato" : "Instant Analysis"}
                </div>
            </div>
        </div>
    );
};
