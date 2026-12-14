"use client";

import { fetchPublicLead } from "@/lib/analytics/meta-public-lead";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion, useReducedMotion } from "framer-motion";
import { X, CheckCircle2, Lock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Alert, AlertDescription } from "@/components/ui/Alert";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/Dialog";
import { Spinner } from "@/components/ui/Spinner";

const formSchema = z.object({
    firstName: z.string().min(1, "First name is required"),
    email: z.string().email("Valid email required"),
});

type FormData = z.infer<typeof formSchema>;

export function ExitIntentChecklist({ locale = "en" }: { locale?: "en" | "es" }) {
    const [submissionId] = useState(() => crypto.randomUUID());
    const [isVisible, setIsVisible] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [submissionError, setSubmissionError] = useState(false);
    const reduceMotion = useReducedMotion();

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<FormData>({
        resolver: zodResolver(formSchema),
    });

    useEffect(() => {
        const handleMouseLeave = (e: MouseEvent) => {
            if (e.clientY <= 0 && !sessionStorage.getItem("checklist_shown") &&
                !document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) {
                sessionStorage.setItem("checklist_shown", "1");
                setIsVisible(true);
            }
        };

        document.body.addEventListener("mouseleave", handleMouseLeave);
        return () => document.body.removeEventListener("mouseleave", handleMouseLeave);
    }, []);

    const onSubmit = async (data: FormData) => {
        setIsSubmitting(true);
        setIsSuccess(false);
        setSubmissionError(false);

        const payload = {
            event_type: "CONSTRUCTION_CHECKLIST_SUBMITTED",
            contact: {
                first_name: data.firstName,
                email: data.email,
                tags: ["LM_Construction_ProfitLeakChecklist", "Interest_Construction"],
            },
            intent: {
                lead_magnet_type: "CONSTRUCTION_PROFIT_LEAK_CHECKLIST",
                primary_service_interest: "CONSTRUCTION_BLUEPRINT",
            },
            business: {
                industry: "CONSTRUCTION",
            },
            meta: {
                submission_id: submissionId,
                locale,
                version: "1.0",
                submitted_at: new Date().toISOString(),
            },
        };

        try {
            const response = await fetchPublicLead("/api/ghl/intake", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (!response.ok || result.success !== true) {
                throw new Error(result.message || `Server error: ${response.status}`);
            }

            setIsSuccess(true);
        } catch {
            setSubmissionError(true);
            setIsSuccess(false);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleOpenChange = (open: boolean) => {
        setIsVisible(open);
        if (open) sessionStorage.setItem("checklist_shown", "1");
        else reset();
    };

    return (
        <Dialog open={isVisible} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button unstyled className="sr-only focus:not-sr-only focus:fixed focus:bottom-4 focus:left-4 focus:z-[9998] focus:rounded-lg focus:bg-gold-500 focus:px-4 focus:py-2 focus:font-bold focus:text-brand-900">
                    Request the Contractor Profit Leak Checklist
                </Button>
            </DialogTrigger>
            <DialogContent
                asChild
                layerClassName="z-[9999]"
                overlayClassName="bg-brand-950/80 backdrop-blur-sm"
                className="rounded-3xl border-gold-500/30 p-8 shadow-2xl sm:p-10"
                onEscapeKeyDown={event => { event.preventDefault(); setIsVisible(false); }}
            >
                <motion.div initial={reduceMotion ? false : { y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                    <div className="pointer-events-none absolute right-0 top-0 size-64 -translate-y-1/2 translate-x-1/2 rounded-full bg-gold-500/10 blur-[80px]" />
                    <DialogClose asChild>
                        <Button unstyled
                            aria-label="Close checklist request"
                            className="absolute top-3 right-3 flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-50 hover:text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                        >
                            <X className="size-5" aria-hidden="true" />
                        </Button>
                    </DialogClose>

                        {isSuccess ? (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="text-center py-8"
                            >
                                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                    <CheckCircle2 className="w-8 h-8 text-green-700" />
                                </div>
                                <DialogTitle asChild><h3 className="text-2xl font-heading font-bold text-brand-900 mb-3">Request Received</h3></DialogTitle>
                                <DialogDescription className="text-slate-600">Your checklist request was received.</DialogDescription>
                            </motion.div>
                        ) : (
                            <>
                                <DialogTitle asChild><h3 className="mb-2 pr-6 text-xl font-heading font-bold text-brand-900">
                                    Before You Go — Get the Contractor Profit Leak Checklist
                                </h3></DialogTitle>
                                <DialogDescription className="text-sm text-slate-600 mb-8">
                                    Get the quick checklist contractors use to spot where profit may be slipping.
                                </DialogDescription>

                                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                                    <div>
                                        <label htmlFor="checklist-first-name" className="sr-only">First name</label>
                                        <Input unstyled
                                            id="checklist-first-name"
                                            {...register("firstName")}
                                            type="text"
                                            autoComplete="given-name"
                                            aria-invalid={Boolean(errors.firstName)}
                                            aria-describedby={errors.firstName ? "checklist-first-name-error" : undefined}
                                            placeholder="First name"
                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-brand-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 transition-colors text-sm"
                                        />
                                        {errors.firstName && (
                                            <p id="checklist-first-name-error" className="mt-1 text-xs text-red-600" role="alert">{errors.firstName.message}</p>
                                        )}
                                    </div>
                                    <div>
                                        <label htmlFor="checklist-email" className="sr-only">Email address</label>
                                        <Input unstyled
                                            id="checklist-email"
                                            {...register("email")}
                                            type="email"
                                            autoComplete="email"
                                            aria-invalid={Boolean(errors.email)}
                                            aria-describedby={errors.email ? "checklist-email-error" : undefined}
                                            placeholder="Email address"
                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-brand-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 transition-colors text-sm"
                                        />
                                        {errors.email && (
                                            <p id="checklist-email-error" className="mt-1 text-xs text-red-600" role="alert">{errors.email.message}</p>
                                        )}
                                    </div>
                                    {submissionError && <Alert variant="destructive"><AlertDescription>We could not receive your request. Please try again.</AlertDescription></Alert>}
                                    <Button unstyled
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="w-full py-3.5 px-6 bg-gold-500 hover:bg-gold-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-brand-900 font-bold font-heading rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
                                    >
                                        {isSubmitting ? (
                                            <>
                                                <Spinner />
                                                Sending...
                                            </>
                                        ) : (
                                            "Send Me the Checklist"
                                        )}
                                    </Button>
                                    <div className="flex items-center justify-center gap-2 mt-4 text-xs text-slate-400">
                                        <Lock className="w-3.5 h-3.5" />
                                        <span>No spam. Unsubscribe anytime.</span>
                                    </div>
                                </form>
                            </>
                        )}
                </motion.div>
            </DialogContent>
        </Dialog>
    );
}
