"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useState } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { useLocale } from "next-intl";
import { normalizeRevenue, normalizeIndustry, type GhlPayload } from "@/lib/ghl/contract";
import { submitGhlLead } from "@/lib/ghl/submit-lead";
import { Button } from "@/components/ui/Button";
import { Input, NativeSelect } from "@/components/ui/FormControls";
import { Alert, AlertDescription } from "@/components/ui/Alert";

// Form Schema (Frontend-only validation)
const formSchema = z.object({
    name: z.string().min(1, "Full name is required"),
    email: z.string().email("Invalid email address"),
    phone: z.string().min(10, "Valid phone number is required"),
    businessType: z.string(),
    revenueRange: z.string(),
});

type FormData = z.infer<typeof formSchema>;

interface TaxAnalysisFormProps {
    industry: "construction" | "real-estate" | "hospitality";
    source: string;
}

export function TaxAnalysisForm({ industry, source }: TaxAnalysisFormProps) {
    const locale = useLocale();
    const es = locale === "es";
    const [submissionId] = useState(() => crypto.randomUUID());
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<FormData>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            businessType: industry,
        },
    });

    const onSubmit = async (data: FormData) => {
        setIsSubmitting(true);
        setSubmitError(null);

        const payload: GhlPayload = {
            event_type: "TAX_ANALYSIS_SUBMITTED",
            contact: {
                first_name: data.name.split(" ")[0],
                last_name: data.name.split(" ").slice(1).join(" "),
                email: data.email,
                phone: data.phone
            },
            business: {
                industry: normalizeIndustry(data.businessType),
                annual_revenue_band: normalizeRevenue(data.revenueRange),
                revenue_range_label: data.revenueRange,
            },
            intent: {
                primary_service_interest: "TAX_PLANNING",
                lead_magnet_type: "TAX_SAVINGS_ANALYSIS",
            },
            answers: { source },
            meta: {
                version: "1.0",
                submitted_at: new Date().toISOString(),
                locale,
                source_page: `/tax-savings-analysis/${industry === "construction" ? "contractors" : industry}`,
                submission_id: submissionId,
            }
        };

        const result = await submitGhlLead(payload);
        if (result.success) setIsSuccess(true);
        else setSubmitError(es ? "No pudimos enviar tu solicitud. Revisa tus datos, espera un minuto y vuelve a intentarlo." : result.message);
        setIsSubmitting(false);
    };

    if (isSuccess) {
        return (
            <div role="status" className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 text-center">
                <CheckCircle2 aria-hidden="true" className="size-12 text-green-700 mx-auto mb-5" />
                <h2 className="text-2xl font-heading font-bold text-brand-900 mb-3">
                    {es ? "Solicitud recibida" : "Request Received"}
                </h2>
                <p className="text-slate-700">
                    {es
                        ? "Recibimos tu solicitud de análisis fiscal. Aún no se ha confirmado la entrega por correo electrónico."
                        : "We received your request for a tax analysis. Email delivery has not been confirmed."}
                </p>
            </div>
        );
    }

    const fields = [
        { key: "name", type: "text", label: es ? "Nombre completo" : "Full Name", error: "Escribe tu nombre completo." },
        { key: "email", type: "email", label: es ? "Correo electrónico" : "Email Address", error: "Escribe un correo electrónico válido." },
        { key: "phone", type: "tel", label: es ? "Teléfono" : "Phone Number", error: "Escribe un número de teléfono válido." },
    ] as const;

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-brand-900 p-6 sm:p-8 text-center">
                <h2 className="text-xl sm:text-2xl font-heading font-bold text-white mb-2">
                    {es ? "Solicita tu análisis fiscal gratuito" : "Get Your Free Tax Savings Analysis"}
                </h2>
                <p className="text-brand-100 text-sm">{es ? "Comparte los datos de tu negocio para solicitar un análisis de ahorro fiscal." : "Share your business details to request a tax savings analysis."}</p>
            </div>

            <form noValidate onSubmit={handleSubmit(onSubmit)} className="p-5 sm:p-8 space-y-5 text-brand-950">
                {fields.map(({ key, type, label, error }) => (
                    <div key={key}>
                        <label htmlFor={`analysis-${key}`} className="block mb-1 text-sm font-semibold">{label}</label>
                        <Input {...register(key)} id={`analysis-${key}`} type={type} required
                            autoComplete={key === "phone" ? "tel" : key} placeholder={label}
                            aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `analysis-${key}-error` : undefined} />
                        {errors[key] && <p id={`analysis-${key}-error`} role="alert" className="text-rose-800 text-sm">{es ? error : errors[key]?.message}</p>}
                    </div>
                ))}
                <div>
                    <label htmlFor="analysis-business" className="block mb-1 text-sm font-semibold">{es ? "Tipo de negocio" : "Business type"}</label>
                    <NativeSelect {...register("businessType")} id="analysis-business">
                        <option value="construction">{es ? "Construcción y contratistas" : "Construction / Contractor"}</option>
                        <option value="real-estate">{es ? "Bienes raíces" : "Real Estate"}</option>
                        <option value="hospitality">{es ? "Hoteles y restaurantes" : "Hospitality"}</option>
                        <option value="other">{es ? "Otro" : "Other"}</option>
                    </NativeSelect>
                </div>
                <div>
                    <label htmlFor="analysis-revenue" className="block mb-1 text-sm font-semibold">{es ? "Rango de ingresos anuales" : "Annual revenue range"}</label>
                    <NativeSelect {...register("revenueRange")} id="analysis-revenue">
                        <option value="under_100k">{es ? "Menos de $100,000" : "Under $100,000"}</option>
                        <option value="100k_500k">$100,000 – $500,000</option>
                        <option value="500k_1m">$500,000 – $1,000,000</option>
                        <option value="1m_3m">$1,000,000 – $3,000,000</option>
                        <option value="3m_5m">$3,000,000 – $5,000,000</option>
                        <option value="5m_plus">$5,000,000+</option>
                    </NativeSelect>
                </div>
                {submitError && <Alert variant="destructive"><AlertDescription>{submitError}</AlertDescription></Alert>}
                <Button unstyled type="submit" disabled={isSubmitting} className="w-full px-3 py-4 rounded-lg bg-gold-500 text-brand-950 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900">
                    {isSubmitting ? (es ? "Enviando…" : "Submitting...") : submitError ? (es ? "Volver a intentar" : "Retry Request") : (es ? "Solicitar mi análisis gratuito" : "Request My Free Analysis")}
                </Button>
                <div className="flex items-start gap-2 pt-1">
                    <ShieldCheck aria-hidden="true" className="size-4 text-slate-600 shrink-0" />
                    <p className="text-sm text-slate-700">{es ? "Usamos tus datos para responder a tu solicitud." : "Your information is used to respond to your request."}</p>
                </div>
            </form>
        </div>
    );
}
