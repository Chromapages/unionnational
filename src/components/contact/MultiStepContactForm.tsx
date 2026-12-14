"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { AlertCircle, ArrowRight, Building2, CheckCircle2, Handshake, Shield, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { submitContactForm } from "@/app/[locale]/contact/actions";
import { ContactCalendar } from "./ContactCalendar";
import { DEFAULT_GHL_CALENDAR_URL } from "@/lib/booking";
import { getCalendarUrl } from "@/lib/security/content-urls";
import { useContactDraftNavigation, type ContactProtection } from "./ContactDraftNavigation";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Alert, AlertDescription } from "@/components/ui/Alert";
import { beginPublicLead } from "@/lib/analytics/meta-public-lead";
import { getMetaLeadGrant } from "@/lib/analytics/meta-consent";
import { META_FORM_GRANT_HEADER, META_FORM_PIXEL_HEADER, META_LEAD_GRANT_HEADER } from "@/lib/analytics/meta-lead-grant";
import { beginContactClaim, reportMetaContactLead } from "@/lib/analytics/meta-contact-lead-client";
import { useMetaConfig } from "@/components/seo/MetaReviewedBoundary";

const consultationGoal = z.enum(["tax-reduction", "audit-defense", "restructure", "partnership", "industry-inquiry"]);
const contactFormSchema = z.object({
    _hpt: z.string().optional(),
    goal: z.union([consultationGoal, z.literal("")]).transform((goal, ctx) => {
        if (goal) return goal;
        ctx.addIssue({ code: "custom", message: "Please select a primary goal." });
        return z.NEVER;
    }),
    clientType: z.enum(["business", "individual"]),
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    email: z.string().trim().max(254).email(),
    phone: z.string().trim().max(30).optional(),
    message: z.string().trim().max(2_000).optional(),
    privacy: z.boolean().refine(Boolean).transform(() => true as const),
});

type ContactDraft = z.input<typeof contactFormSchema>;
type ContactData = z.output<typeof contactFormSchema>;
type InquiryView = "goal" | "details";
const emptyContactDraft = {
    _hpt: "", goal: "", clientType: "business", firstName: "", lastName: "",
    email: "", phone: "", message: "", privacy: false,
} as const;
const contactFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900";
type ConsultationGoal = ContactData["goal"];
type SubmissionState = { status: "idle" | "sending" | "success" | "error" | "unconfirmed" | "conflict" };
const CONTACT_REPLY_TIMEOUT_MS = 20_000;

const RECEIPT_KEY = "unt-contact-receipt:v1";
type ScheduleStage = "form" | "calendar" | "later" | "received";

// Only UI state, not identity, inquiry contents or appointment confirmation.
function readReceipt(): ScheduleStage {
    try {
        const marker = sessionStorage.getItem(RECEIPT_KEY);
        if (marker === "later") return "later";
        if (marker === "received") return "received";
    } catch { /* Storage can be blocked. */ }
    return "form";
}

const initialStage = () => "form" as const;
const dontSubscribe = () => () => {};

export function MultiStepContactForm({ title, subtitle, industry, calendarUrl, officePhone }: {
    title?: string; subtitle?: string; industry?: "restaurants" | "construction";
    calendarUrl?: string | null; officePhone?: { label: string; href: string };
}) {
    const t = useTranslations(industry ? "IndustryContact" : "ContactPage.MultiStepForm");
    const locale = useLocale();
    const meta = useMetaConfig();
    const navigation = useContactDraftNavigation();
    const publish = navigation?.publish;
    const clearRegistration = navigation?.clearRegistration;
    const submissionId = useRef<string | null>(null);
    const [localStage, setLocalStage] = useState<ScheduleStage | null>(null);
    const storedStage = useSyncExternalStore(dontSubscribe, industry ? initialStage : readReceipt, initialStage);
    const scheduleStage = localStage ?? storedStage;
    const [view, setView] = useState<InquiryView>(industry ? "details" : "goal");
    const [submission, setSubmission] = useState<SubmissionState>({ status: "idle" });
    const [goalError, setGoalError] = useState(false);
    const stepHeadingRef = useRef<HTMLHeadingElement>(null);
    const successHeadingRef = useRef<HTMLHeadingElement>(null);
    const inFlight = useRef(false);
    const retryData = useRef<ContactData | null>(null);
    const request = useRef<AbortController | null>(null);
    const deliveryAlert = useRef<HTMLDivElement>(null);
    const previousView = useRef(view);
    const previousScheduleStage = useRef<ScheduleStage>("form");

    useEffect(() => {
        if ((previousView.current !== view || previousScheduleStage.current !== scheduleStage) && !document.querySelector("dialog[open], [data-privacy-preferences-dialog]")) {
            const heading = stepHeadingRef.current;
            heading?.focus({ preventScroll: true });
            heading?.scrollIntoView?.({ block: "start", behavior: "instant" });
        }
        previousView.current = view;
        previousScheduleStage.current = scheduleStage;
    }, [view, scheduleStage]);

    useEffect(() => {
        if (submission.status === "success") successHeadingRef.current?.focus();
    }, [submission.status]);

    useEffect(() => () => request.current?.abort(), []);
    useEffect(() => {
        if ((submission.status === "unconfirmed" || submission.status === "conflict") && !document.querySelector("dialog[open], [data-privacy-preferences-dialog]")) deliveryAlert.current?.focus();
    }, [submission.status]);

    const { control, register, handleSubmit, reset, setValue, clearErrors, formState: { errors, isSubmitting } } = useForm<ContactDraft, unknown, ContactData>({
        resolver: zodResolver(contactFormSchema),
        mode: "onBlur",
        shouldUnregister: false,
        defaultValues: { ...emptyContactDraft, goal: industry ? "industry-inquiry" : "" },
    });
    const draft = useWatch({ control });
    const selectedGoal = draft.goal;

    const goals = industry ? [] : [
        { id: "tax-reduction", label: t("step1.goals.taxReduction"), helper: t("step1.helpers.taxReduction"), icon: TrendingDown },
        { id: "audit-defense", label: t("step1.goals.auditDefense"), helper: t("step1.helpers.auditDefense"), icon: Shield },
        { id: "restructure", label: t("step1.goals.restructure"), helper: t("step1.helpers.restructure"), icon: Building2 },
        { id: "partnership", label: t("step1.goals.partnership"), helper: t("step1.helpers.partnership"), icon: Handshake },
    ] as const;
    const selected = goals.find((goal) => goal.id === selectedGoal);

    const selectGoal = (goal: ConsultationGoal) => {
        setGoalError(false);
        clearErrors("goal");
        setValue("goal", goal);
    };

    const continueToDetails = () => {
        if (!selected) {
            setGoalError(true);
            document.getElementById("consultation-goal-tax-reduction")?.focus();
            return;
        }
        setView("details");
    };

    const changeSchedule = (next: ScheduleStage) => {
        setLocalStage(next);
        try {
            if (next === "form") sessionStorage.removeItem(RECEIPT_KEY);
            else sessionStorage.setItem(RECEIPT_KEY, next === "later" ? "later" : "received");
        } catch { /* The current view still works without storage. */ }
    };

    const startAnotherRequest = () => {
        submissionId.current = null;
        retryData.current = null;
        setSubmission({ status: "idle" });
        reset();
        setGoalError(false);
        setView("goal");
        changeSchedule("form");
    };

    const onValid = async (data: ContactData) => {
        if (inFlight.current || scheduleStage !== "form" || submission.status === "conflict") return;
        inFlight.current = true;
        if (!industry) publish?.({ kind: "delivery", reason: "sending" });
        setSubmission({ status: "sending" });
        try {
            const fields = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, String(value ?? "")]));
            fields.locale = locale;
            fields.submissionId = submissionId.current ??= crypto.randomUUID();
            if (industry) {
                const form = new FormData();
                for (const [key, value] of Object.entries(fields)) form.append(key, value);
                form.append("industry", industry);
                const lead = beginPublicLead();
                if (lead) form.set(META_FORM_GRANT_HEADER, lead.grant);
                if (lead?.claim) {
                    for (const [key, value] of Object.entries(lead.claim.headers)) form.set(key, value);
                }
                const result = await submitContactForm(null, form);
                if (result.status === "success" && result.newlyAccepted) lead?.accepted(result.formPixel ?? null);
                setSubmission({ status: result.status === "success" ? "success" : "error" });
                return;
            }

            const controller = new AbortController();
            request.current = controller;
            const deadline = setTimeout(() => controller.abort(), CONTACT_REPLY_TIMEOUT_MS);
            const grant = meta?.contactLeadEnabled ? getMetaLeadGrant() : null;
            const path = `/${locale}/contact`;
            // A fragment or client-side arrival can leave a URL/referrer the SDK cannot use.
            // Select one transport before submission. Never retry an uncertain SDK dispatch.
            const formLead = grant && meta && window.location.pathname === path &&
                (meta.independentLeads || window.location.href !== meta.origin + path || document.referrer !== "")
                ? beginPublicLead(grant) : undefined;
            const claim = formLead ? formLead.claim
                : grant && meta?.independentLeads ? beginContactClaim(meta, path, grant) : undefined;
            try {
                const response = await fetch("/api/contact", {
                    method: "POST",
                    redirect: "error",
                    headers: {
                        "Content-Type": "application/json",
                        ...(grant && { [META_LEAD_GRANT_HEADER]: grant }),
                        ...(formLead && { [META_FORM_GRANT_HEADER]: formLead.grant }),
                        ...claim?.headers,
                    },
                    body: JSON.stringify(fields),
                    signal: controller.signal,
                });
                claim?.observeStatus(response.status);
                const receipt = response.ok ? await response.json() : null;
                if (receipt?.acknowledged === true) {
                    retryData.current = null;
                    reset();
                    setSubmission({ status: "idle" });
                    changeSchedule("calendar");
                    if (!controller.signal.aborted && !meta?.independentLeads) {
                        if (formLead) {
                            if (grant === getMetaLeadGrant()) formLead.accepted(response.headers.get(META_FORM_PIXEL_HEADER));
                        } else void reportMetaContactLead(receipt.measurementReceipt, grant, meta, path);
                    }
                } else if (response.status === 409) {
                    setSubmission({ status: "conflict" });
                } else if (response.status >= 500 || retryData.current) {
                    retryData.current = data;
                    setSubmission({ status: "unconfirmed" });
                } else setSubmission({ status: "error" });
            } finally {
                clearTimeout(deadline);
                request.current = null;
            }
        } catch {
            if (industry) setSubmission({ status: "error" });
            else {
                retryData.current = data;
                setSubmission({ status: "unconfirmed" });
            }
        } finally {
            inFlight.current = false;
        }
    };

    const sending = submission.status === "sending" || isSubmitting;
    const unconfirmed = submission.status === "unconfirmed";
    const conflict = submission.status === "conflict";

    const deliveryReason = conflict ? "conflict" : unconfirmed ? "unconfirmed" : sending ? "sending" : null;
    const hasDraft = Boolean(draft.goal || draft.firstName || draft.lastName || draft.email || draft.phone || draft.message || draft.privacy);
    const protectionKind = scheduleStage !== "form" ? "receipt" : deliveryReason ? "delivery" : hasDraft ? "draft" : "pristine";
    useLayoutEffect(() => {
        if (industry || !publish) return;
        const snapshot: ContactProtection = protectionKind === "delivery" && deliveryReason
            ? { kind: "delivery", reason: deliveryReason }
            : protectionKind === "draft" ? { kind: "draft" }
            : { kind: "clear", reason: protectionKind === "receipt" ? "receipt" : "pristine" };
        publish(snapshot);
    }, [industry, publish, protectionKind, deliveryReason]);
    useLayoutEffect(() => industry ? undefined : clearRegistration, [industry, clearRegistration]);

    const fieldOverrides = industry ? "border-slate-700 text-sm placeholder:text-slate-700 focus-visible:border-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-900 focus-visible:ring-offset-2" : undefined;

    if (submission.status === "success") {
        return (
            <div className="flex min-h-[430px] flex-col items-center justify-center rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-2xl" role="status" aria-live="polite">
                <CheckCircle2 className="h-14 w-14 text-emerald-600" aria-hidden="true" />
                <h2 ref={successHeadingRef} tabIndex={-1} className="mt-5 font-heading text-3xl font-bold text-brand-900">{t("success.title")}</h2>
                <p className="mt-3 max-w-md leading-7 text-slate-700">{t("success.message")}</p>
            </div>
        );
    }

    const showReceipt = !industry && scheduleStage !== "form";
    const showingCalendar = scheduleStage === "calendar";
    const heading = showReceipt ? t(showingCalendar ? "schedule.title" : "success.title")
        : view === "goal" ? title || t("step1.fallbackTitle") : industry && title || t("step2.title");
    const linkButton = `inline-flex min-h-11 items-center rounded-sm text-left text-sm font-semibold text-brand-900 underline underline-offset-4 ${contactFocus}`;
    const call = officePhone && <Button asChild unstyled><a href={officePhone.href} className={cn(linkButton, "mt-2")}>{officePhone.label}</a></Button>;
    const embedUrl = showingCalendar ? new URL(getCalendarUrl(calendarUrl) ?? DEFAULT_GHL_CALENDAR_URL) : null;
    const firstNameError = errors.firstName && t(errors.firstName.type === "too_big" ? "validation.nameTooLong" : "validation.firstNameRequired");
    const lastNameError = errors.lastName && t(errors.lastName.type === "too_big" ? "validation.nameTooLong" : "validation.lastNameRequired");
    const emailError = errors.email && t(errors.email.type === "too_big" ? "validation.emailTooLong" : "validation.emailInvalid");

    return (
        <div data-contact-inquiry={!industry || undefined} className={cn("relative rounded-3xl border border-slate-200 bg-white text-brand-900 sm:p-8", industry ? "overflow-hidden p-5 shadow-2xl" : "p-4 shadow-xl")}>
            {!industry && !showReceipt && (
                <ol aria-label={t("progressLabel")} className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-700">
                    <li aria-current={view === "goal" ? "step" : undefined} className={cn(view === "goal" && "font-bold text-brand-900")}>{t("progressGoal")}</li>
                    <li aria-current={view === "details" ? "step" : undefined} className={cn(view === "details" && "font-bold text-brand-900")}>{t("progressDetails")}</li>
                </ol>
            )}
            <h2 ref={stepHeadingRef} tabIndex={-1} data-contact-stage={!industry || undefined} className={cn("font-heading text-2xl font-bold", !industry && !showReceipt && "focus:outline-solid focus:outline-2 focus:outline-offset-2 focus:outline-brand-900")}>{heading}</h2>
            {!industry && <p id="contact-locale-replacement-status" role="status" aria-live="polite" aria-atomic="true" className="text-sm text-slate-700 [&:not(:empty)]:mt-2">{navigation?.replacementFailed ? t("localeReplaceError") : ""}</p>}
            {showReceipt ? (
                <>
                    <p className="mt-2 text-sm leading-6 text-slate-700">{t(showingCalendar ? "schedule.intro" : scheduleStage === "later" ? "schedule.laterMessage" : "schedule.returnMessage")}</p>
                    {showingCalendar ? (
                        <>
                            <div className="mt-2 flex flex-wrap gap-x-5">
                                <Button unstyled type="button" className={linkButton} onClick={() => changeSchedule("later")}>{t("schedule.later")}</Button>
                                {call}
                            </div>
                            {embedUrl && <ContactCalendar url={embedUrl.origin + embedUrl.pathname} />}
                        </>
                    ) : (
                        <>
                            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
                                <Button unstyled type="button" className={linkButton} onClick={() => changeSchedule("calendar")}>{t("schedule.reopen")}</Button>
                                <Button unstyled type="button" className={linkButton} onClick={startAnotherRequest}>{t("schedule.another")}</Button>
                            </div>
                            {call}
                        </>
                    )}
                </>
            ) : <form onSubmit={event => {
                if (view === "goal") {
                    event.preventDefault();
                    continueToDetails();
                    return;
                }
                if (retryData.current) {
                    event.preventDefault();
                    void onValid(retryData.current);
                } else void handleSubmit(onValid)(event);
            }} noValidate>
                <input type="text" {...register("_hpt")} tabIndex={-1} autoComplete="off" aria-hidden="true" className="pointer-events-none absolute -inset-full opacity-0" />
                <input type="hidden" {...register("clientType")} />
                <input type="hidden" {...register("goal")} />

                {view === "goal" && (
                        <div>
                            <p className="mt-2 text-sm leading-6 text-slate-600">{subtitle || t("step1.fallbackSubtitle")}</p>
                            <div className="mt-6 grid gap-3" role="radiogroup" aria-label={t("step1.fallbackTitle")} aria-invalid={goalError} aria-describedby={goalError ? "consultation-goal-error" : undefined}>
                                {goals.map(({ id, label, helper, icon: Icon }) => (
                                    <label key={id} htmlFor={`consultation-goal-${id}`} data-contact-field className={cn("relative flex min-h-11 cursor-pointer items-start gap-2 rounded-xl border-2 p-3 text-left focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-900", selectedGoal === id ? "border-gold-700 bg-gold-50" : "border-slate-600 hover:bg-slate-50")}>
                                        <Input unstyled
                                            id={`consultation-goal-${id}`}
                                            type="radio"
                                            value={id}
                                            name="consultation-goal"
                                            checked={selectedGoal === id}
                                            onChange={() => selectGoal(id)}
                                            className="sr-only"
                                        />
                                        <Icon className="mt-0.5 size-6 shrink-0 text-brand-900" aria-hidden="true" />
                                        <span className="min-w-0"><span className="block text-sm font-bold">{label}{selectedGoal === id && <CheckCircle2 className="ml-1 inline size-4 text-gold-700" aria-hidden="true" />}</span><span className="mt-1 block text-sm leading-5 text-slate-700">{helper}</span></span>
                                    </label>
                                ))}
                            </div>
                            {(goalError || errors.goal) && <p id="consultation-goal-error" className="mt-3 flex items-center gap-2 text-sm text-rose-700" role="alert"><AlertCircle className="h-4 w-4" aria-hidden="true" />{t("step1.errorMessage")}</p>}
                            <Button unstyled type="button" onClick={continueToDetails} className={cn("mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-900 px-5 font-bold text-white transition hover:bg-gold-500 hover:text-brand-950", contactFocus)}>
                                {t("step1.continueButton")}<ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            {call}
                            <p className="mt-3 text-sm leading-5 text-slate-700">{t("microcopy")}</p>
                        </div>
                )}
                {view === "details" && (
                        <div>
                            <p className="mt-2 text-sm text-slate-700">{industry && subtitle || t("step2.subtitle")}</p>
                            {!industry && selected && (
                                <>
                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 rounded-lg border border-gold-200 bg-gold-50 px-3 py-1">
                                        <p className="text-sm"><strong>{t("selectedGoal")}</strong> {selected.label}</p>
                                        <Button unstyled type="button" aria-label={t("changeGoal")} disabled={sending || unconfirmed || conflict} onClick={() => setView("goal")} className={cn(linkButton, "disabled:opacity-60")}>{t("change")}</Button>
                                    </div>
                                    <p className="mt-4 text-sm text-slate-700">{t("draftNotice")}</p>
                                    <p className="mt-2 text-sm text-slate-700">{t("requiredFields")}</p>
                                </>
                            )}
                            <fieldset disabled={!industry && (sending || unconfirmed)}>
                            <div className="mt-6 grid gap-4 sm:grid-cols-2">
                                <Field id="firstName" label={t("step2.labels.firstName")} error={firstNameError} industry={industry}><Input id="firstName" required maxLength={100} autoComplete="given-name" {...register("firstName")} aria-invalid={Boolean(errors.firstName)} aria-describedby={errors.firstName ? "firstName-error" : undefined} className={fieldOverrides} placeholder={t("step2.placeholders.firstName")} /></Field>
                                <Field id="lastName" label={t("step2.labels.lastName")} error={lastNameError} industry={industry}><Input id="lastName" required maxLength={100} autoComplete="family-name" {...register("lastName")} aria-invalid={Boolean(errors.lastName)} aria-describedby={errors.lastName ? "lastName-error" : undefined} className={fieldOverrides} placeholder={t("step2.placeholders.lastName")} /></Field>
                                <Field id="email" label={t("step2.labels.email")} error={emailError} industry={industry}><Input id="email" required maxLength={254} type="email" autoComplete="email" {...register("email")} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} className={fieldOverrides} placeholder={t("step2.placeholders.email")} /></Field>
                                <Field id="phone" label={t("step2.labels.phone")} error={errors.phone && t("validation.phoneInvalid")} industry={industry}><Input id="phone" type="tel" autoComplete="tel" maxLength={30} {...register("phone")} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : undefined} className={fieldOverrides} placeholder={t("step2.placeholders.phone")} /></Field>
                            </div>
                            <Field id="message" label={t("step2.labels.message")} error={errors.message && t("validation.messageInvalid")} industry={industry} className="mt-4">
                                <p id="message-warning" className={cn("mb-2 leading-5 text-slate-700", industry ? "text-xs" : "text-sm")}>{t("messageWarning")}</p>
                                <Textarea id="message" rows={2} maxLength={2_000} {...register("message")} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "message-warning message-error" : "message-warning"} className={fieldOverrides} placeholder={t("step2.placeholders.message")} />
                            </Field>
                            <label data-contact-field={!industry || undefined} className={cn("mt-4 flex min-h-11 cursor-pointer items-start gap-3 leading-5 text-slate-700", industry ? "text-xs" : "text-sm")}>
                                <Input unstyled type="checkbox" required {...register("privacy")} aria-invalid={Boolean(errors.privacy)} aria-describedby={errors.privacy ? "privacy-error" : undefined} className={cn("mt-1 size-5 shrink-0 accent-brand-900", contactFocus)} />
                                <span>{!industry && <><strong>{t("required")}</strong>{" · "}</>}{t.rich("step2.privacyText", { privacyLink: chunks => <Link href="/legal/privacy-policy" className={cn("rounded-sm font-semibold underline", contactFocus, industry && "inline-flex min-h-11 items-center")}>{chunks}</Link> })}</span>
                            </label>
                            {errors.privacy && <p id="privacy-error" className={cn("mt-1 text-rose-700", industry ? "text-xs" : "text-sm")} role="alert">{t("validation.privacyRequired")}</p>}
                            </fieldset>
                            {submission.status === "error" && <Alert variant="destructive" className="mt-4"><AlertDescription>{t("errorMessage")}</AlertDescription></Alert>}
                            {!industry && (unconfirmed || conflict) && (
                                <Alert ref={deliveryAlert} tabIndex={-1} variant={conflict ? "destructive" : "warning"} className="mt-4 focus:outline-2 focus:outline-offset-2 focus:outline-solid focus:outline-brand-900">
                                    <AlertCircle aria-hidden="true" />
                                    <AlertDescription>{t(conflict ? "conflictMessage" : "timeoutMessage")}</AlertDescription>
                                </Alert>
                            )}
                            {!industry && <span className="sr-only" role="status">{sending ? t("step2.sending") : ""}</span>}
                            <Button unstyled type="submit" disabled={sending || conflict} className={cn("mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gold-500 px-5 font-bold text-brand-950 transition hover:bg-gold-400 disabled:opacity-60", contactFocus)}>{sending ? t("step2.sending") : unconfirmed || (industry && submission.status === "error") ? t("step2.retryButton") : t("step2.submitButton")} {!sending && <ArrowRight className="h-4 w-4" aria-hidden="true" />}</Button>
                            {call}
                            <p className={cn("mt-3 text-center leading-5 text-slate-700", industry ? "text-xs" : "text-sm")}>{t("microcopy")}</p>
                        </div>
                )}
            </form>}
        </div>
    );
}

function Field({ id, label, error, className, industry, children }: { id: string; label: string; error?: string | false; className?: string; industry?: string; children: React.ReactNode }) {
    return <div className={className} data-contact-field={!industry || undefined}><label htmlFor={id} className={cn("mb-1.5 block font-bold text-slate-700", industry ? "text-xs uppercase tracking-wide" : "text-sm")}>{label}</label>{children}{error && <p id={`${id}-error`} className={cn("mt-1 text-rose-700", industry ? "text-xs" : "text-sm")} role="alert">{error}</p>}</div>;
}
