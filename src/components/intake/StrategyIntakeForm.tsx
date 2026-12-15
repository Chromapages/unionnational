"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion, AnimatePresence } from "framer-motion";
import {
    TrendingUp,
    Building2,
    Calendar,
    Users,
    CheckCircle2,
    ArrowRight,
    ArrowLeft,
    Zap,
    Scale,
    Search,
    PiggyBank,
    BarChart3,
    ShieldCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { normalizeEntityType, normalizeIndustry, normalizePreferredNextStep, normalizeRevenue, normalizeUrgency, type GhlPayload } from "@/lib/ghl/contract";
import { submitGhlLead } from "@/lib/ghl/submit-lead";
import { Button } from "@/components/ui/Button";
import { Input, NativeSelect, Textarea } from "@/components/ui/FormControls";
import { Alert, AlertDescription } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

// --- Form Schema (Funnel Map 07 & CRM Pipeline 08 Optimized) ---
const intakeSchema = z.object({
    // Step 1: Core Basics
    firstName: z.string().min(2, "First name is required"),
    lastName: z.string().min(2, "Last name is required"),
    email: z.string().email("Valid email required"),
    phone: z.string().min(10, "Valid phone required"),
    companyName: z.string().min(2, "Company name is required"),
    
    // Step 2: Business Profile
    industry: z.string().min(1, "Please select an industry"),
    businessType: z.enum(['Service-Based', 'Product/E-commerce', 'Brick & Mortar', 'High-Growth Tech', 'Other']),
    state: z.string().min(2, "Required"),
    revenueRange: z.enum(['$0-$100k', '$100k-$500k', '$500k-$1M', '$1M-$3M', '$3M-$5M', '$5M+']),
    
    // Step 3: Entity & Financial Health
    entityType: z.enum(['Sole Proprietorship', 'LLC (Single)', 'LLC (Multi)', 'S-Corp', 'C-Corp', 'Other']),
    hasAccountant: z.enum(['Yes, I have an accountant', 'I do it myself', 'I have a bookkeeper only', 'No professional help']),
    booksStatus: z.enum(['Books are current', 'Somewhat behind', 'Major cleanup needed', 'I don&apos;t know']),
    interestedInSCorp: z.boolean(),
    
    // Step 4: Needs & Interest
    primaryPainPoint: z.string().min(1, "Please tell us what's most important"),
    servicesOfInterest: z.array(z.string()).min(1, "Select at least one service"),
    
    // Step 5: Urgency & Investment
    urgency: z.enum(['Immediate (This month)', '1-3 Months', 'Looking for next year', 'Just researching']),
    investmentWillingness: z.enum(['Yes, ready to invest in strategy', 'Maybe, depending on ROI', 'Mostly looking for free advice']),
    preferredNextStep: z.enum(['Book Strategy Call Now', 'Receive Email Summary', 'Wait for callback']),
});

type IntakeData = z.infer<typeof intakeSchema>;

// Only translate labels. The intake contract uses the original option values.
const spanishChoices: Record<string, string> = {
    "Service-Based": "Servicios",
    "Product/E-commerce": "Productos o comercio electrónico",
    "Brick & Mortar": "Local físico",
    "High-Growth Tech": "Tecnología de rápido crecimiento",
    "Other": "Otra",
    "Sole Proprietorship": "Empresa individual",
    "LLC (Single)": "LLC de un solo miembro",
    "LLC (Multi)": "LLC de varios miembros",
    "Yes, I have an accountant": "Tengo un contador",
    "I do it myself": "La llevo yo",
    "I have a bookkeeper only": "Solo tengo apoyo para registrar las cuentas",
    "No professional help": "No recibo ayuda profesional",
    "Books are current": "Están al día",
    "Somewhat behind": "Hay algunos atrasos",
    "Major cleanup needed": "Necesitan una revisión completa",
    "I don&apos;t know": "No lo sé",
    "S-Corp Advantage": "Ventajas de una S-Corp",
    "Fractional CFO Strategy": "Dirección financiera a tiempo parcial",
    "Proactive Tax Planning": "Planificación fiscal anticipada",
    "Strategic Visibility/Books": "Contabilidad e informes financieros",
    "Premium Tax Filing": "Preparación de declaraciones de impuestos",
    "Immediate (This month)": "Este mes",
    "1-3 Months": "En 1 a 3 meses",
    "Looking for next year": "El próximo año",
    "Just researching": "Solo busco información",
    "Yes, ready to invest in strategy": "Sí, quiero invertir en asesoría",
    "Maybe, depending on ROI": "Tal vez, según el beneficio esperado",
    "Mostly looking for free advice": "Busco principalmente orientación gratuita",
    "Book Strategy Call Now": "Reservar una llamada",
    "Receive Email Summary": "Recibir un resumen por correo electrónico",
    "Wait for callback": "Esperar una llamada",
    "Schedule your preliminary review on our calendar today.": "Elija una fecha y hora en nuestro calendario.",
    "Get a strategy profile delivered to your inbox first.": "Prefiero recibir primero un resumen de mi evaluación.",
    "Have an advisor reach out to you via phone.": "Prefiero que un asesor me llame."
};

export const StrategyIntakeForm = () => {
    const submissionId = useRef(crypto.randomUUID());
    const [step, setStep] = useState(1);
    const [direction, setDirection] = useState(0);
    const [isComplete, setIsComplete] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const router = useRouter();
    const locale = useLocale();
    const es = locale === "es";
    const choice = (value: string) => es ? spanishChoices[value] ?? value : value.replace("&apos;", "'");
    const progress = useRef<HTMLSpanElement>(null);
    const [stepError, setStepError] = useState(false);

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        trigger,
        formState: { errors, isSubmitting },
    } = useForm<IntakeData>({
        resolver: zodResolver(intakeSchema),
        mode: "onChange",
        defaultValues: {
            servicesOfInterest: [],
            interestedInSCorp: false,
        }
    });

    const currentRevenue = watch("revenueRange");
    const currentEntity = watch("entityType");
    const currentUrgency = watch("urgency");
    const currentAccountant = watch("hasAccountant");
    const currentBooks = watch("booksStatus");
    const currentInvest = watch("investmentWillingness");
    const currentNextStep = watch("preferredNextStep");
    const currentBusType = watch("businessType");

    // --- Navigation Logic ---
    const handleNext = async () => {
        let fieldsToValidate: (keyof IntakeData)[] = [];
        if (step === 1) fieldsToValidate = ['firstName', 'lastName', 'email', 'phone', 'companyName'];
        if (step === 2) fieldsToValidate = ['industry', 'businessType', 'state', 'revenueRange'];
        if (step === 3) fieldsToValidate = ['entityType', 'hasAccountant', 'booksStatus'];
        if (step === 4) fieldsToValidate = ['primaryPainPoint', 'servicesOfInterest'];
        if (step === 5) fieldsToValidate = ['urgency', 'investmentWillingness', 'preferredNextStep'];
        
        const isStepValid = await trigger(fieldsToValidate, { shouldFocus: true });
        setStepError(!isStepValid);
        if (isStepValid) {
            progress.current?.focus();
            setDirection(1);
            setStep(s => s + 1);
        }
    };

    const handleBack = () => {
        setStepError(false);
        setSubmitError(null);
        progress.current?.focus();
        setDirection(-1);
        setStep(s => s - 1);
    };

    const onSubmit = async (data: IntakeData) => {
        setSubmitError(null);
        const payload: GhlPayload = {
            event_type: "GENERAL_INQUIRY_SUBMITTED",
            contact: {
                first_name: data.firstName,
                last_name: data.lastName,
                email: data.email,
                phone: data.phone
            },
            business: {
                business_name: data.companyName,
                industry: normalizeIndustry(data.industry),
                annual_revenue_band: normalizeRevenue(data.revenueRange),
                entity_type: normalizeEntityType(data.entityType),
                business_type: data.businessType,
                state_location: data.state,
                revenue_range_label: data.revenueRange,
            },
            intent: {
                lead_magnet_type: "STRATEGY_INTAKE",
                urgency: normalizeUrgency(data.urgency),
                pain_points: [data.primaryPainPoint],
                services_of_interest: data.servicesOfInterest,
                preferred_next_step: normalizePreferredNextStep(data.preferredNextStep),
            },
            answers: {
                has_accountant: data.hasAccountant,
                books_status: data.booksStatus,
                interested_in_scorp: data.interestedInSCorp,
                investment_willingness: data.investmentWillingness,
            },
            meta: {
                version: "1.0",
                submitted_at: new Date().toISOString(),
                locale,
                source_page: "/intake",
                submission_id: submissionId.current,
            }
        };

        const result = await submitGhlLead(payload);
        if (!result.success) {
            if (!es) setSubmitError(result.message);
            else if (result.message.startsWith("Too many attempts")) setSubmitError("Espere un minuto antes de volver a intentarlo.");
            else if (result.message.startsWith("Please review")) setSubmitError("Revise sus respuestas y vuelva a intentarlo.");
            else setSubmitError("No pudimos enviar la evaluación. Sus respuestas siguen aquí. Vuelva a intentarlo.");
            return;
        }

        if (data.preferredNextStep === 'Book Strategy Call Now') router.push(`/${locale}/book`);
        else setIsComplete(true);
    };

    const slideVariants = {
        enter: (d: number) => ({ x: d > 0 ? 40 : -40, opacity: 0 }),
        center: { x: 0, opacity: 1 },
        exit: (d: number) => ({ x: d < 0 ? 40 : -40, opacity: 0 }),
    };

    if (isComplete) {
        return (
            <div role="status" className="bg-white rounded-[2rem] p-5 sm:p-12 lg:p-20 text-center border-2 border-slate-100 shadow-3xl max-w-2xl mx-auto">
                <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-10 shadow-inner">
                    <CheckCircle2 className="w-12 h-12 text-emerald-600" />
                </div>
                <h2 className="text-2xl sm:text-4xl font-bold text-brand-900 font-heading mb-6 tracking-tighter uppercase">{es ? "Evaluación recibida" : "Assessment Received"}</h2>
                <p className="text-xl text-brand-900/80 mb-12 leading-relaxed font-light">
                    {es ? "Recibimos su evaluación y su preferencia de contacto. Aún no ha reservado una cita. Si lo desea, puede hacerlo ahora." : "Your assessment and preferred next step were received. No appointment has been scheduled yet; you can book a time now if you prefer."}
                </p>
                <div className="flex flex-col gap-4">
                    <Button unstyled type="submit"
                        onClick={() => router.push(`/${locale}/book`)}
                        className="bg-brand-900 text-white font-black px-4 sm:px-10 py-5 rounded-2xl hover:bg-gold-500 hover:text-brand-900 transition-all text-xl shadow-xl shadow-brand-900/20"
                    >
                        {es ? "Reservar una llamada" : "Schedule Strategy Call Now"}
                    </Button>
                    <Button unstyled type="submit"
                        onClick={() => router.push(`/${locale}`)}
                        className="min-h-11 text-slate-600 font-bold hover:text-brand-900 transition-colors uppercase tracking-widest text-xs"
                    >
                        {es ? "Volver al inicio" : "Return to Homepage"}
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-[2.5rem] shadow-[0_32px_80px_rgba(0,0,0,0.06)] border border-slate-100 overflow-hidden relative">
                {/* Progress Header */}
                <div className="bg-slate-50/50 border-b border-slate-100 px-4 py-5 sm:px-10 sm:py-8">
                    <div className="flex justify-between items-center mb-6">
                        <span ref={progress} tabIndex={-1} aria-live="polite" className="scroll-mt-32 text-[10px] font-black text-brand-900/80 uppercase tracking-[0.3em]">{es ? `Paso ${step} de 5` : `Lifecycle Stage: Intake (${step}/5)`}</span>
                        <div className="flex gap-1.5">
                            {[1, 2, 3, 4, 5].map(s => (
                                <div 
                                    key={s} 
                                    className={cn(
                                        "h-2 rounded-full transition-all duration-700",
                                        step === s ? "w-10 bg-gold-500" : (step > s ? "w-4 bg-brand-900" : "w-4 bg-slate-200")
                                    )}
                                />
                            ))}
                        </div>
                    </div>
                </div>

                <form noValidate onSubmit={handleSubmit(onSubmit, () => setStepError(true))} className="px-4 py-7 sm:px-10 sm:py-12 lg:px-16 lg:py-16">
                    <AnimatePresence mode="wait" custom={direction}>
                        <motion.div
                            key={step}
                            custom={direction}
                            variants={slideVariants}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                            className="space-y-10"
                        >
                            {/* STEP 1: CORE BASICS (Funnel 07 Sync) */}
                            {step === 1 && (
                                <div className="space-y-8 text-center sm:text-left">
                                    <div className="space-y-3">
                                        <h2 className="text-2xl sm:text-4xl font-bold text-brand-900 font-heading tracking-tighter uppercase underline decoration-gold-500/30 underline-offset-8">{es ? "Datos de contacto" : "Core Profile"}</h2>
                                        <p className="text-brand-900/80 text-lg font-light leading-relaxed">{es ? "Indique su nombre y cómo podemos comunicarnos con usted." : "Let&apos;s verify your identity and business context."}</p>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                        <div className="space-y-3">
                                            <label htmlFor="intake-firstName" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Nombre" : "First Name"}</label>
                                            <Input unstyled id="intake-firstName" aria-invalid={!!errors.firstName} aria-describedby={errors.firstName ? "error-firstName" : undefined} {...register("firstName")} className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-2xl px-6 py-4 transition-all shadow-sm italic" placeholder={es ? "Ej. María" : "e.g. Michael"} />
                                            {errors.firstName && <p id="error-firstName" role="alert" className="text-rose-700 text-xs mt-1 font-bold">{es ? "Escriba su nombre con al menos dos caracteres." : errors.firstName.message}</p>}
                                        </div>
                                        <div className="space-y-3">
                                            <label htmlFor="intake-lastName" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Apellido" : "Last Name"}</label>
                                            <Input unstyled id="intake-lastName" aria-invalid={!!errors.lastName} aria-describedby={errors.lastName ? "error-lastName" : undefined} {...register("lastName")} className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-2xl px-6 py-4 transition-all shadow-sm italic" placeholder={es ? "Ej. López" : "e.g. Ross"} />
                                            {errors.lastName && <p id="error-lastName" role="alert" className="text-rose-700 text-xs mt-1 font-bold">{es ? "Escriba su apellido con al menos dos caracteres." : errors.lastName.message}</p>}
                                        </div>
                                    </div>
                                    <div className="space-y-6">
                                        <div className="space-y-3">
                                            <label htmlFor="intake-companyName" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Nombre legal de la empresa" : "Company Legal Name"}</label>
                                            <div className="relative">
                                                <Building2 className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-gold-500 transition-colors" size={20} />
                                                <Input unstyled id="intake-companyName" aria-invalid={!!errors.companyName} aria-describedby={errors.companyName ? "error-companyName" : undefined} {...register("companyName")} className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-2xl pl-14 pr-6 py-4 transition-all shadow-sm italic font-bold" placeholder={es ? "Ej. Servicios del Valle LLC" : "Union National Ventures LLC"} />
                                            </div>
                                            {errors.companyName && <p id="error-companyName" role="alert" className="text-rose-700 text-xs mt-1 font-bold">{es ? "Escriba el nombre legal de su empresa." : errors.companyName.message}</p>}
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                            <div className="space-y-3">
                                                <label htmlFor="intake-email" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Correo electrónico de trabajo" : "Business Email"}</label>
                                                <Input unstyled id="intake-email" aria-invalid={!!errors.email} aria-describedby={errors.email ? "error-email" : undefined} {...register("email")} type="email" className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-2xl px-6 py-4 transition-all shadow-sm italic" placeholder={es ? "maria@example.com" : "michael@domain.com"} />
                                                {errors.email && <p id="error-email" role="alert" className="text-rose-700 text-xs mt-1 font-bold">{es ? "Escriba un correo electrónico válido." : errors.email.message}</p>}
                                            </div>
                                            <div className="space-y-3">
                                                <label htmlFor="intake-phone" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Teléfono" : "Direct Phone"}</label>
                                                <Input unstyled id="intake-phone" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "error-phone" : undefined} {...register("phone")} className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-2xl px-6 py-4 transition-all shadow-sm italic" placeholder="(555) 000-0000" />
                                                {errors.phone && <p id="error-phone" role="alert" className="text-rose-700 text-xs mt-1 font-bold">{es ? "Escriba un teléfono de al menos diez dígitos." : errors.phone.message}</p>}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 2: BUSINESS PROFILE (Funnel 07 Sync) */}
                            {step === 2 && (
                                <div className="space-y-8">
                                    <div className="space-y-3">
                                        <h2 className="text-2xl sm:text-4xl font-bold text-brand-900 font-heading tracking-tighter uppercase underline decoration-gold-500/30 underline-offset-8">{es ? "Su negocio" : "Operating Scale"}</h2>
                                        <p className="text-brand-900/80 text-lg font-light">{es ? "Cuéntenos a qué se dedica su empresa y dónde opera." : "We specialize in specific operating footprints."}</p>
                                    </div>
                                    
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                        <div className="space-y-3">
                                            <label htmlFor="intake-industry" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Sector principal" : "Primary Industry"}</label>
                                            <NativeSelect unstyled id="intake-industry" {...register("industry")} className="w-full min-w-0 bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white rounded-2xl px-3 py-4 transition-all cursor-pointer font-bold italic">
                                                <option value="">{es ? "Seleccione un sector" : "Select Industry..."}</option>
                                                <option value="Construction">{es ? "Construcción" : "Construction"}</option>
                                                <option value="Restaurant">{es ? "Restaurantes y hotelería" : "Restaurant / Hospitality"}</option>
                                                <option value="Real Estate">{es ? "Bienes raíces y desarrollo inmobiliario" : "Real Estate / Dev"}</option>
                                                <option value="Professional Services">{es ? "Servicios profesionales" : "Professional Services"}</option>
                                                <option value="E-commerce">{es ? "Comercio minorista y electrónico" : "Retail / E-commerce"}</option>
                                                <option value="Other">{es ? "Otro sector" : "Other Specialized"}</option>
                                            </NativeSelect>
                                        </div>
                                        <div className="space-y-3">
                                            <label htmlFor="intake-state" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Estado donde opera" : "Operating State"}</label>
                                            <Input unstyled id="intake-state" {...register("state")} className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 focus:bg-white outline-none rounded-2xl px-6 py-4 transition-all shadow-sm italic" placeholder={es ? "Ej. Utah" : "e.g. Florida"} />
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <label className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Modelo de negocio" : "Model Type"}</label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            {['Service-Based', 'Product/E-commerce', 'Brick & Mortar', 'High-Growth Tech'].map((type) => (
                                                <Button unstyled
                                                    key={type}
                                                    type="button"
                                                    aria-pressed={currentBusType === type}
                                                    onClick={() => setValue("businessType", type as IntakeData['businessType'])}
                                                    className={cn(
                                                        "p-4 rounded-xl border-2 transition-all cursor-pointer font-bold text-center text-xs tracking-tighter w-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                        currentBusType === type ? "border-gold-500 bg-gold-500/5 text-brand-900 shadow-sm" : "border-slate-100 bg-white text-slate-600 hover:border-gold-500/30"
                                                    )}
                                                >
                                                    {choice(type)}
                                                </Button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="space-y-4 pt-4 border-t border-slate-100">
                                        <label className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1 block mb-6">{es ? "Ingresos brutos anuales" : "Gross Annual Revenue (High Fit Signal)"}</label>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            {['$0-$100k', '$100k-$500k', '$500k-$1M', '$1M-$3M', '$3M-$5M', '$5M+'].map((range) => (
                                                <Button unstyled
                                                    key={range}
                                                    type="button"
                                                    aria-pressed={currentRevenue === range}
                                                    onClick={() => setValue("revenueRange", range as IntakeData['revenueRange'])}
                                                    className={cn(
                                                        "p-5 rounded-2xl border-2 transition-all cursor-pointer font-black text-center text-sm w-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                        currentRevenue === range ? "border-brand-950 bg-brand-950 text-gold-500 shadow-xl" : "border-slate-100 bg-slate-50 text-slate-600 hover:border-gold-500/30"
                                                    )}
                                                >
                                                    {range}
                                                </Button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 3: ENTITY & HEALTH (Funnel 07 Sync) */}
                            {step === 3 && (
                                <div className="space-y-8">
                                    <div className="space-y-3 text-left">
                                        <h2 className="text-2xl sm:text-4xl font-bold text-brand-900 font-heading tracking-tighter uppercase underline decoration-gold-500/30 underline-offset-8">{es ? "Situación financiera" : "Financial Health"}</h2>
                                        <p className="text-brand-900/80 text-lg font-light">{es ? "La estructura de su empresa puede influir en los impuestos que paga." : "Structure determines your maximum savings ceiling."}</p>
                                    </div>

                                    <div className="grid grid-cols-1 gap-10">
                                        <div className="space-y-4">
                                            <label className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Estructura legal actual" : "Current Entity Selection"}</label>
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                {['Sole Proprietorship', 'LLC (Single)', 'LLC (Multi)', 'S-Corp', 'C-Corp', 'Other'].map((entity) => (
                                                    <Button unstyled
                                                        key={entity}
                                                        type="button"
                                                        aria-pressed={currentEntity === entity}
                                                        onClick={() => setValue("entityType", entity as IntakeData['entityType'])}
                                                        className={cn(
                                                            "p-4 rounded-xl border-2 transition-all cursor-pointer font-bold text-center text-[11px] leading-tight w-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                            currentEntity === entity ? "border-brand-900 bg-brand-900 text-white shadow-lg" : "border-slate-100 bg-slate-50 text-slate-600 hover:border-gold-500/30"
                                                        )}
                                                    >
                                                        {choice(entity)}
                                                    </Button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-6 border-t border-slate-100">
                                            <div className="space-y-4">
                                                <label className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "¿Quién lleva su contabilidad?" : "Accounting Support"}</label>
                                                <div className="space-y-2">
                                                    {['Yes, I have an accountant', 'I do it myself', 'I have a bookkeeper only', 'No professional help'].map(opt => (
                                                        <Button unstyled
                                                            key={opt}
                                                            type="button"
                                                            aria-pressed={currentAccountant === opt}
                                                            onClick={() => setValue("hasAccountant", opt as IntakeData['hasAccountant'])}
                                                            className={cn(
                                                                "px-6 py-3 rounded-xl border-2 transition-all cursor-pointer text-sm font-bold flex justify-between items-center group w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                                currentAccountant === opt ? "border-gold-500 bg-gold-50 text-brand-900" : "border-slate-50 bg-slate-50 text-slate-600 hover:border-gold-500/20"
                                                            )}
                                                        >
                                                            {choice(opt)}
                                                            <span className={cn("w-2 h-2 rounded-full", currentAccountant === opt ? "bg-gold-500" : "bg-slate-200")} />
                                                        </Button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="space-y-4">
                                                <label className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "¿Están al día sus registros contables?" : "Current Book Accuracy"}</label>
                                                <div className="space-y-2">
                                                    {['Books are current', 'Somewhat behind', 'Major cleanup needed', 'I don&apos;t know'].map(opt => (
                                                        <Button unstyled
                                                            key={opt}
                                                            type="button"
                                                            aria-pressed={currentBooks === opt}
                                                            onClick={() => setValue("booksStatus", opt as IntakeData['booksStatus'])}
                                                            className={cn(
                                                                "px-6 py-3 rounded-xl border-2 transition-all cursor-pointer text-sm font-bold flex justify-between items-center w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                                currentBooks === opt ? "border-brand-900 bg-brand-900 text-white" : "border-slate-50 bg-slate-50 text-slate-600 hover:border-gold-500/20"
                                                            )}
                                                        >
                                                            {choice(opt)}
                                                            <span className={cn("w-2 h-2 rounded-full", currentBooks === opt ? "bg-gold-500 shadow-[0_0_8px_gold]" : "bg-slate-200")} />
                                                        </Button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 4: PAIN & INTEREST */}
                            {step === 4 && (
                                <div className="space-y-8">
                                    <div className="space-y-3">
                                        <h2 className="text-2xl sm:text-4xl font-bold text-brand-900 font-heading tracking-tighter uppercase underline decoration-gold-500/30 underline-offset-8">{es ? "Sus prioridades" : "Strategic Priorities"}</h2>
                                        <p className="text-brand-900/80 text-lg font-light leading-relaxed">{es ? "Indique qué le gustaría resolver primero." : "What part of the \"Growth OS\" is broken?"}</p>
                                    </div>

                                    <div className="space-y-4">
                                        <label htmlFor="intake-primaryPainPoint" className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "¿Cuál es su principal dificultad financiera?" : "Your Primary Financial Friction Point?"}</label>
                                        <Textarea unstyled
                                            id="intake-primaryPainPoint" {...register("primaryPainPoint")}
                                            className="w-full bg-slate-50 border-2 border-transparent focus:border-gold-500/50 outline-none rounded-2xl px-8 py-6 transition-all h-36 resize-none italic text-lg leading-relaxed"
                                            placeholder={es ? "Ej. Las ventas aumentan, pero me cuesta cubrir los gastos del mes." : "e.g. I'm making great revenue but my bank account is empty, or I'm terrified of my next tax bill..."}
                                        />
                                    </div>

                                    <div className="space-y-4 pt-6">
                                        <label className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1 block mb-4">{es ? "¿Qué servicios le interesan?" : "Advisory Pillars of Interest"}</label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {[
                                                { id: 'scorp', label: 'S-Corp Advantage', icon: TrendingUp },
                                                { id: 'cfo', label: 'Fractional CFO Strategy', icon: BarChart3 },
                                                { id: 'planning', label: 'Proactive Tax Planning', icon: PiggyBank },
                                                { id: 'bookkeeping', label: 'Strategic Visibility/Books', icon: Search },
                                                { id: 'filing', label: 'Premium Tax Filing', icon: ShieldCheck }
                                            ].map(item => (
                                                <label key={item.id} className="flex items-center gap-4 p-5 rounded-2xl border-2 border-slate-100 bg-white cursor-pointer hover:border-gold-500/50 transition-all group has-[:checked]:border-gold-500 has-[:checked]:bg-gold-500/5">
                                                    <div className="relative flex items-center justify-center">
                                                        <Input unstyled
                                                            type="checkbox" 
                                                            value={item.label}
                                                            {...register("servicesOfInterest")}
                                                            className="peer sr-only"
                                                        />
                                                        <div className="w-6 h-6 border-2 border-slate-200 rounded-lg group-hover:border-gold-500 peer-checked:bg-gold-500 peer-checked:border-gold-500 transition-all flex items-center justify-center">
                                                            <CheckCircle2 size={14} className="text-white scale-0 peer-checked:scale-100 transition-transform" />
                                                        </div>
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <span className="font-black text-brand-900 text-[11px] uppercase tracking-widest leading-none mb-1">{choice(item.label)}</span>
                                                        <span className="text-[10px] text-slate-600 font-light italic">{es ? "Servicio de asesoría" : "Available advisory route"}</span>
                                                    </div>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 5: URGENCY & LOGIC (Funnel 07 Sync) */}
                            {step === 5 && (
                                <div className="space-y-10">
                                    <div className="space-y-3">
                                        <h2 className="text-2xl sm:text-4xl font-bold text-brand-900 font-heading tracking-tighter uppercase underline decoration-gold-500/30 underline-offset-8">{es ? "Próximos pasos" : "Deployment Urgency"}</h2>
                                        <p className="text-brand-900/80 text-lg font-light leading-relaxed">{es ? "¿Cuándo le gustaría empezar?" : "How fast do we need to implement these changes?"}</p>
                                    </div>

                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                                        <div className="space-y-6">
                                            <div className="space-y-3">
                                                <label className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "Plazo" : "Timeline"}</label>
                                                <div className="space-y-2">
                                                    {['Immediate (This month)', '1-3 Months', 'Looking for next year', 'Just researching'].map(t => (
                                                        <Button unstyled
                                                            key={t}
                                                            type="button"
                                                            aria-pressed={currentUrgency === t}
                                                            onClick={() => setValue("urgency", t as IntakeData['urgency'])}
                                                            className={cn(
                                                                "p-4 rounded-xl border-2 transition-all cursor-pointer font-bold flex justify-between items-center text-sm w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                                currentUrgency === t ? "border-brand-900 bg-brand-900 text-white" : "border-slate-50 bg-slate-50 text-slate-600 hover:border-gold-500/30"
                                                            )}
                                                        >
                                                            {choice(t)}
                                                            <CheckCircle2 className={cn("w-5 h-5", currentUrgency === t ? "text-gold-500" : "text-transparent")} />
                                                        </Button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="space-y-3">
                                                <label className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "¿Está dispuesto a invertir en asesoría?" : "Investment Readiness"}</label>
                                                <div className="space-y-2">
                                                    {['Yes, ready to invest in strategy', 'Maybe, depending on ROI', 'Mostly looking for free advice'].map(opt => (
                                                        <Button unstyled
                                                            key={opt}
                                                            type="button"
                                                            aria-pressed={currentInvest === opt}
                                                            onClick={() => setValue("investmentWillingness", opt as IntakeData['investmentWillingness'])}
                                                            className={cn(
                                                                "p-4 rounded-xl border-2 transition-all cursor-pointer font-bold flex justify-between items-center text-sm w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                                currentInvest === opt ? "border-brand-900 bg-brand-900 text-white" : "border-slate-50 bg-slate-50 text-slate-600 hover:border-gold-500/30"
                                                            )}
                                                        >
                                                            {choice(opt)}
                                                            <Zap className={cn("w-5 h-5", currentInvest === opt ? "text-gold-500" : "text-transparent")} />
                                                        </Button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-6">
                                            <div className="space-y-3">
                                                <label className="text-[10px] font-black text-brand-900/80 uppercase tracking-[0.2em] ml-1">{es ? "¿Cómo prefiere continuar?" : "Preferred Next Step"}</label>
                                                <div className="space-y-4">
                                                    {[
                                                        { id: 'Book Strategy Call Now', icon: Calendar, desc: 'Schedule your preliminary review on our calendar today.' },
                                                        { id: 'Receive Email Summary', icon: Search, desc: 'Get a strategy profile delivered to your inbox first.' },
                                                        { id: 'Wait for callback', icon: Users, desc: 'Have an advisor reach out to you via phone.' }
                                                    ].map(opt => (
                                                        <Button unstyled
                                                            key={opt.id}
                                                            type="button"
                                                            aria-pressed={currentNextStep === opt.id}
                                                            onClick={() => setValue("preferredNextStep", opt.id as IntakeData['preferredNextStep'])}
                                                            className={cn(
                                                                "p-6 rounded-2xl border-2 transition-all cursor-pointer flex flex-col gap-2 group relative overflow-hidden w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900",
                                                                currentNextStep === opt.id ? "border-gold-500 bg-gold-500/5 text-brand-900" : "border-slate-50 bg-slate-50 text-slate-600 hover:border-gold-500/20"
                                                            )}
                                                        >
                                                            <span className="flex justify-between items-center">
                                                                <span className="font-black uppercase tracking-widest text-[11px]">{choice(opt.id)}</span>
                                                                <opt.icon className={cn("w-5 h-5 transition-transform group-hover:scale-110", currentNextStep === opt.id ? "text-gold-600" : "text-slate-300")} />
                                                            </span>
                                                            <span className="text-xs leading-relaxed italic text-slate-600">{choice(opt.desc)}</span>
                                                        </Button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>

                    {stepError && step > 1 && (
                        <Alert variant="destructive" className="mt-6">
                            <AlertDescription>{es ? [
                                "", "", "Indique su sector, estado, modelo de negocio e ingresos anuales.",
                                "Seleccione la estructura legal, el apoyo contable y el estado de sus registros.",
                                "Describa su dificultad financiera y seleccione al menos un servicio.",
                                "Elija un plazo, su disposición a invertir y cómo prefiere continuar.",
                            ][step] : "Complete all required fields and choices in this step."}</AlertDescription>
                        </Alert>
                    )}
                    {submitError && <Alert variant="destructive" className="mt-8"><AlertDescription>{submitError}</AlertDescription></Alert>}

                    {/* Footer Controls (Institutional Style) */}
                    <div className="flex flex-col-reverse sm:flex-row gap-5 justify-between items-center mt-10 pt-10 border-t border-slate-100 italic">
                        {step > 1 ? (
                            <Button unstyled
                                type="button" 
                                onClick={handleBack}
                                className="flex items-center gap-3 min-h-11 text-slate-600 font-bold hover:text-brand-900 transition-colors uppercase tracking-[0.2em] text-[10px]"
                            >
                                <ArrowLeft className="w-5 h-5" /> {es ? "Atrás" : "Roll Back Step"}
                            </Button>
                        ) : (
                            <div className="flex items-center gap-3 text-slate-600 pointer-events-none uppercase tracking-[0.2em] text-[10px]">
                                <Scale size={18} /> {es ? "Datos de la empresa" : "Qualified Business Intake"}
                            </div>
                        )}

                        {step < 5 ? (
                            <Button unstyled
                                type="button" 
                                onClick={handleNext}
                                className="bg-brand-900 text-white font-black px-5 sm:px-12 py-5 rounded-2xl flex items-center gap-4 hover:bg-gold-500 hover:text-brand-900 transition-all shadow-[0_10px_30px_rgba(0,0,0,0.1)] group text-sm uppercase tracking-widest"
                            >
                                {es ? "Continuar" : "Continue Path"} <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                            </Button>
                        ) : (
                            <Button unstyled
                                type="submit"
                                disabled={isSubmitting || !watch('preferredNextStep')}
                                aria-label={isSubmitting ? (locale === "es" ? "Enviando…" : "Submitting…") : undefined}
                                className="bg-brand-900 text-white font-black px-5 sm:px-12 py-5 rounded-2xl flex items-center gap-4 hover:bg-gold-500 hover:text-brand-900 transition-all shadow-[0_20px_50px_rgba(0,0,0,0.15)] disabled:opacity-50 text-sm uppercase tracking-widest"
                            >
                                {isSubmitting ? <Spinner className="size-6" /> : submitError ? (es ? "Reintentar" : "Retry Submission") : (es ? "Enviar evaluación" : "Submit Assessment")}
                            </Button>
                        )}
                    </div>
                </form>
            </div>

            {/* Credibility Footer */}
            <div className="mt-16 flex flex-wrap justify-center items-center gap-12 text-slate-700 transition-all duration-1000">
                <div className="flex items-center gap-3 font-bold text-[10px] tracking-[0.2em] text-slate-500 uppercase">
                    <ShieldCheck className="w-5 h-5 text-gold-600" /> {es ? "Protección de datos" : "Secure Data Protocol"}
                </div>
                <div className="flex items-center gap-3 font-bold text-[10px] tracking-[0.2em] text-slate-500 uppercase">
                    <TrendingUp className="w-5 h-5 text-gold-600" /> {es ? "Estrategia empresarial" : "Strategic Alignment"}
                </div>
                <div className="flex items-center gap-3 font-bold text-[10px] tracking-[0.2em] text-slate-500 uppercase">
                    <Scale className="w-5 h-5 text-gold-600" /> {es ? "Cumplimiento normativo" : "Regulatory Compliance"}
                </div>
            </div>
        </div>
    );
};
