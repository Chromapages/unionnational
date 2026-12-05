"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocale } from "next-intl";
import { PrimaryServiceEnum, type GhlPayload } from "@/lib/ghl/contract";
import { submitGhlLead } from "@/lib/ghl/submit-lead";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Alert, AlertDescription } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

const formSchema = z.object({
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    email: z.string().email("Valid email required"),
    phone: z.string().optional(),
    companyName: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

const fieldClass = (invalid: boolean) => cn(
    "w-full px-4 py-3 rounded-xl border bg-slate-50 text-brand-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors text-sm",
    invalid
        ? "border-feedback-error ring-1 ring-feedback-error focus:border-feedback-error focus:ring-feedback-error"
        : "border-slate-200 focus:ring-gold-500/30 focus:border-gold-500",
);

interface BookLeadFormProps {
    bookSlug: string;
    leadMagnetTag?: string;
    serviceLane?: string;
    className?: string;
}

export function BookLeadForm({ bookSlug, leadMagnetTag, serviceLane, className }: BookLeadFormProps) {
    const locale = useLocale();
    const [submissionId] = useState(() => crypto.randomUUID());
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<FormData>({
        resolver: zodResolver(formSchema),
    });

    const onSubmit = async (data: FormData) => {
        setIsSubmitting(true);
        setErrorMessage(null);

        const tags = leadMagnetTag ? [leadMagnetTag] : [];

        const parsedService = PrimaryServiceEnum.safeParse(serviceLane?.toUpperCase().replace(/-/g, "_"));
        const payload: GhlPayload = {
            event_type: "BOOK_DOWNLOAD_SUBMITTED",
            contact: {
                first_name: data.firstName,
                last_name: data.lastName,
                email: data.email,
                phone: data.phone || undefined,
                tags,
            },
            business: {
                business_name: data.companyName || undefined,
            },
            intent: {
                lead_magnet_type: "BOOK_DOWNLOAD",
                primary_service_interest: parsedService.success ? parsedService.data : undefined,
            },
            answers: serviceLane ? { service_lane: serviceLane } : undefined,
            meta: {
                version: "1.0",
                submitted_at: new Date().toISOString(),
                locale,
                source_page: `/books/${bookSlug}`,
                book_slug: bookSlug,
                submission_id: submissionId,
            },
        };

        const result = await submitGhlLead(payload);
        if (result.success) setIsSuccess(true);
        else setErrorMessage(result.message);
        setIsSubmitting(false);
    };

    if (isSuccess) {
        return (
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 text-center", className)}
            >
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <CheckCircle2 className="w-8 h-8 text-green-700" />
                </div>
                <h3 className="text-2xl font-heading font-bold text-brand-900 mb-3">
                    Request Received
                </h3>
                <p className="text-slate-600">
                    We received your book request. Email delivery has not been confirmed.
                </p>
            </motion.div>
        );
    }

    return (
        <div className={cn("bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10", className)}>
            <h3 className="text-2xl font-heading font-bold text-brand-900 mb-2">
                Get Your Free Copy
            </h3>
            <p className="text-sm text-slate-500 mb-8">
                Enter your details to request a copy of this book.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                        <label htmlFor="firstName" className="block text-sm font-medium text-slate-700 mb-1.5">
                            First Name
                        </label>
                        <Input unstyled
                            id="firstName"
                            type="text"
                            autoComplete="given-name"
                            placeholder="Jane"
                            {...register("firstName")}
                            aria-invalid={Boolean(errors.firstName)}
                            aria-describedby={errors.firstName ? "firstName-error" : undefined}
                            className={fieldClass(Boolean(errors.firstName))}
                        />
                        {errors.firstName && (
                            <span id="firstName-error" role="alert" className="mt-1 block text-xs text-feedback-error">{errors.firstName.message}</span>
                        )}
                    </div>
                    <div>
                        <label htmlFor="lastName" className="block text-sm font-medium text-slate-700 mb-1.5">
                            Last Name
                        </label>
                        <Input unstyled
                            id="lastName"
                            type="text"
                            autoComplete="family-name"
                            placeholder="Doe"
                            {...register("lastName")}
                            aria-invalid={Boolean(errors.lastName)}
                            aria-describedby={errors.lastName ? "lastName-error" : undefined}
                            className={fieldClass(Boolean(errors.lastName))}
                        />
                        {errors.lastName && (
                            <span id="lastName-error" role="alert" className="mt-1 block text-xs text-feedback-error">{errors.lastName.message}</span>
                        )}
                    </div>
                </div>

                <div>
                    <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">
                        Email Address
                    </label>
                    <Input unstyled
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="jane@company.com"
                        {...register("email")}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? "email-error" : undefined}
                        className={fieldClass(Boolean(errors.email))}
                    />
                    {errors.email && (
                        <span id="email-error" role="alert" className="mt-1 block text-xs text-feedback-error">{errors.email.message}</span>
                    )}
                </div>

                <div>
                    <label htmlFor="phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                        Phone <span className="text-slate-400">(optional)</span>
                    </label>
                    <Input unstyled
                        id="phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="(555) 123-4567"
                        {...register("phone")}
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={errors.phone ? "phone-error" : undefined}
                        className={fieldClass(Boolean(errors.phone))}
                    />
                    {errors.phone && <span id="phone-error" role="alert" className="mt-1 block text-xs text-feedback-error">{errors.phone.message}</span>}
                </div>

                <div>
                    <label htmlFor="companyName" className="block text-sm font-medium text-slate-700 mb-1.5">
                        Business Name <span className="text-slate-400">(optional)</span>
                    </label>
                    <Input unstyled
                        id="companyName"
                        type="text"
                        autoComplete="organization"
                        placeholder="Acme Construction"
                        {...register("companyName")}
                        aria-invalid={Boolean(errors.companyName)}
                        aria-describedby={errors.companyName ? "companyName-error" : undefined}
                        className={fieldClass(Boolean(errors.companyName))}
                    />
                    {errors.companyName && <span id="companyName-error" role="alert" className="mt-1 block text-xs text-feedback-error">{errors.companyName.message}</span>}
                </div>

                {errorMessage && (
                    <Alert variant="destructive"><AlertDescription>{errorMessage}</AlertDescription></Alert>
                )}

                <Button unstyled
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-4 px-6 bg-brand-900 hover:bg-brand-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold font-heading rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
                >
                    {isSubmitting ? (
                        <>
                            <Spinner />
                            Sending...
                        </>
                    ) : (
                        errorMessage ? "Retry Request" : "Request a Copy"
                    )}
                </Button>

                <p className="text-xs text-slate-400 text-center">
                    We respect your privacy. No spam, ever.
                </p>
            </form>
        </div>
    );
}
