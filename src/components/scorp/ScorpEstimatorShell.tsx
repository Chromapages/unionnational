"use client";
// Sync hydration


import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ScorpEstimatorInput, ScorpEstimatorInputSchema, ScorpFitLevel } from "@/lib/scorp/schema";
import { ScorpEstimatorProgress } from "./ScorpEstimatorProgress";
import { ScorpEstimatorStepContact } from "./ScorpEstimatorStepContact";
import { ScorpEstimatorStepStructure } from "./ScorpEstimatorStepStructure";
import { ScorpEstimatorStepFinancials } from "./ScorpEstimatorStepFinancials";
import { ScorpEstimatorResult } from "./ScorpEstimatorResult";
import { AnimatePresence } from "framer-motion";
import { ArrowRight, ArrowLeft, Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { trackMetaEvent } from "@/components/seo/MetaPixel";
import { sanitizeReferrerUrl } from "@/lib/scorp-advantage/referrer";
import { canUseOptionalTracking } from "@/lib/analytics/privacy";
import { Button } from "@/components/ui/Button";

const STEPS = [
    "Contact & Business",
    "Structure & Context",
    "Profit & Payroll",
    "Result"
];

export const ScorpEstimatorShell = () => {
    const submissionId = useRef(crypto.randomUUID());
    const inFlight = useRef(false);
    const searchParams = useSearchParams();
    const [step, setStep] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [captureWarning, setCaptureWarning] = useState<string | null>(null);
    const [result, setResult] = useState<{ fitLevel: ScorpFitLevel; savingsRange: string } | null>(null);

    const methods = useForm<ScorpEstimatorInput>({
        resolver: zodResolver(ScorpEstimatorInputSchema),
        mode: "onBlur",
        defaultValues: {
            full_name: "",
            email: "",
            phone: "",
            business_name: "",
            entity_type: "LLC",
            niche_vertical: "PROFESSIONAL_SERVICES",
            income_subject_to_se_tax: "YES",
            annual_revenue_band: "UNDER_100K",
            estimated_net_profit_range: "UNDER_50K",
            current_payroll_status: "NOT_RUNNING_PAYROLL",
            tax_payroll_readiness: "MEDIUM",
            primary_pain_point: "OVERPAYING_TAXES"
        }
    });

    const { trigger, handleSubmit, setValue } = methods;

    // ─── UTM Tracking Capture ────────────────────────────────────────────────
    useEffect(() => {
        const utms = {
            utm_source: searchParams.get("utm_source"),
            utm_medium: searchParams.get("utm_medium"),
            utm_campaign: searchParams.get("utm_campaign"),
            utm_content: searchParams.get("utm_content"),
            utm_term: searchParams.get("utm_term"),
        };

        Object.entries(utms).forEach(([key, value]) => {
            if (value) setValue(key as keyof ScorpEstimatorInput, value);
        });

        if (typeof document !== "undefined" && document.referrer) {
            setValue("referrer_url", sanitizeReferrerUrl(document.referrer));
        }
    }, [searchParams, setValue]);

    // ─── Phase-Based Tracking ────────────────────────────────────────────────
    const trackEvent = (eventName: string, properties: Record<string, unknown> = {}) => {
        if (!canUseOptionalTracking()) return;
        const win = window as unknown as { dataLayer?: Record<string, unknown>[] };
        if (typeof window !== "undefined" && win.dataLayer) {
            win.dataLayer.push({
                event: eventName,
                ...properties,
                timestamp: new Date().toISOString()
            });
        }
        
        // Meta Pixel tracking
        if (eventName === "estimator_step_completed") {
            trackMetaEvent("CustomEvent", { step: properties.step as string | number, category: "SCorpEstimator" });
        }
        
        console.log(`[Analytics] ${eventName}:`, properties);
    };

    // ─── Data Hygiene ────────────────────────────────────────────────────────
    const normalizePhone = (phone: string) => {
        return phone.replace(/\D/g, ""); // Keep only digits
    };

    const nextStep = async () => {
        let fieldsToValidate: (keyof ScorpEstimatorInput)[] = [];
        
        if (step === 0) {
            fieldsToValidate = ["full_name", "email", "phone", "business_name"];
        } else if (step === 1) {
            fieldsToValidate = ["entity_type", "niche_vertical", "income_subject_to_se_tax"];
        } else if (step === 2) {
            fieldsToValidate = ["annual_revenue_band", "estimated_net_profit_range", "current_payroll_status", "tax_payroll_readiness", "primary_pain_point"];
        }

        const isValid = await trigger(fieldsToValidate);
        if (isValid) {
            trackEvent("estimator_step_completed", { step: step + 1, total_steps: 3 });
            setStep(s => s + 1);
        }
    };

    const prevStep = () => setStep(s => s - 1);

    const onFormSubmit = async (data: ScorpEstimatorInput) => {
        if (inFlight.current) return;
        inFlight.current = true;
        setIsSubmitting(true);
        setSubmitError(null);
        setCaptureWarning(null);
        
        trackEvent("estimator_submission_started");

        try {
            // Clean phone data
            const cleanData = {
                ...data,
                phone: normalizePhone(data.phone),
                locale: document.documentElement.lang === "es" ? "es" : "en",
                submission_id: submissionId.current,
            };

            const response = await fetch("/api/scorp-estimator", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(cleanData)
            });

            const resultData = await response.json();

            if (!response.ok) {
                throw new Error(resultData.message || "Failed to calculate estimate");
            }

            setResult({
                fitLevel: resultData.scorp_fit_level,
                savingsRange: resultData.scorp_estimated_savings
            });
            if (resultData.lead_captured !== true) {
                setCaptureWarning("Your estimate is ready, but your contact details were not received. Please try again later.");
            }

            trackEvent(resultData.lead_captured === true ? "estimator_submitted" : "estimator_calculated", {
                fit_level: resultData.scorp_fit_level,
                high_intent: resultData.high_intent_flag
            });

            // Meta Pixel Lead tracking
            if (resultData.lead_captured === true) trackMetaEvent("Lead", {
                content_category: "SCorpAdvantage",
                content_name: "Estimator Submission",
                value: resultData.scorp_fit_level === "HIGH" ? 500 : 100,
                currency: "USD"
            });

            setStep(3); // Go to result screen
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "An unexpected error occurred. Please try again.";
            setSubmitError(errorMessage);
            console.error("Submission Error:", err);
            trackEvent("estimator_submission_failed", { error: errorMessage });
        } finally {
            inFlight.current = false;
            setIsSubmitting(false);
        }
    };

    return (
        <FormProvider {...methods}>
            <div className="w-full max-w-4xl mx-auto bg-white rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl shadow-brand-900/5 border border-slate-100 p-6 md:p-10 overflow-hidden relative">
                {step < 3 && (
                    <ScorpEstimatorProgress 
                        currentStep={step} 
                        totalSteps={STEPS.length} 
                        stepTitles={STEPS} 
                    />
                )}

                <div className="min-h-[300px] flex flex-col">
                    <AnimatePresence mode="wait">
                        {step === 0 && <ScorpEstimatorStepContact key="s0" />}
                        {step === 1 && <ScorpEstimatorStepStructure key="s1" />}
                        {step === 2 && <ScorpEstimatorStepFinancials key="s2" />}
                        {step === 3 && result && (
                            <div key="s3">
                                {captureWarning && <p role="status" className="mb-4 text-amber-700">{captureWarning}</p>}
                                <ScorpEstimatorResult
                                    fitLevel={result.fitLevel}
                                    savingsRange={result.savingsRange}
                                />
                            </div>
                        )}
                    </AnimatePresence>
                </div>

                {step < 3 && (
                    <div className="mt-12 pt-8 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-6">
                        <Button unstyled
                            type="button"
                            onClick={prevStep}
                            disabled={step === 0 || isSubmitting}
                            className={cn(
                                "flex items-center justify-center gap-2 text-slate-400 font-bold uppercase tracking-widest text-[10px] hover:text-brand-900 transition-colors disabled:opacity-0 py-2",
                            )}
                        >
                            <ArrowLeft size={16} />
                            Back
                        </Button>

                        <div className="flex flex-col items-end gap-2">
                            {submitError && (
                                <p className="text-red-500 text-xs font-medium flex items-center gap-2 mb-2">
                                    <AlertCircle size={14} />
                                    {submitError}
                                </p>
                            )}
                            
                            <Button unstyled
                                type="button"
                                onClick={step === 2 ? handleSubmit(onFormSubmit) : nextStep}
                                disabled={isSubmitting}
                                className="w-full sm:w-auto px-10 py-5 bg-brand-500 text-white font-bold rounded-2xl hover:bg-brand-600 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:scale-100 flex items-center justify-center gap-3 group"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 size={18} className="animate-spin text-gold-500" />
                                        Calculating...
                                    </>
                                ) : (
                                    <>
                                        {step === 2 ? "Get Your Estimate" : "Continue"}
                                        <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </FormProvider>
    );
};
