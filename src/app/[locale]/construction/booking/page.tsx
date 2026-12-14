import { getTranslations } from "next-intl/server";
import { Metadata } from "next";
import Link from "next/link";
import { BookingCalendar } from "@/components/booking/BookingCalendar";
import { X, CheckCircle2, Palmtree, Calendar } from "lucide-react";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "IndustryFlow" });
    return {
        title: t("constructionBookingTitle"),
        description: t("constructionBookingDescription"),
        alternates: localizedAlternates(locale, "/construction/booking"),
    };
}

export default async function ConstructionBookingPage(props: { params: Promise<{ locale: string }> }) {
    const { locale } = await props.params;
    const t = await getTranslations({ locale, namespace: "IndustryFlow" });
    return (
        <div className="min-h-screen bg-brand-900 font-sans selection:bg-emerald-500 selection:text-white flex flex-col">

            {/* Header */}
            <div className="w-full border-b border-brand-800 bg-brand-900/90 backdrop-blur-sm fixed top-0 z-50">
                <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-16 flex items-center justify-between gap-2">
                    <span className="font-heading font-bold text-white text-sm sm:text-lg tracking-wide">
                        Union National Tax <span className="text-emerald-500">{t("construction")}</span>
                    </span>
                    <div className="flex items-center gap-2 sm:gap-4">
                        <span className="text-xs font-bold uppercase sm:tracking-widest text-brand-300">
                            {t("stepBooking")}
                        </span>
                        <Button asChild unstyled><Link
                            href={`/${locale}/vsl/construction`}
                            className="shrink-0 p-2 rounded-full hover:bg-brand-800 text-brand-400 hover:text-white transition-colors"
                            aria-label={t("close")}
                        >
                            <X className="w-5 h-5" />
                        </Link></Button>
                    </div>
                </div>
                {/* Progress Bar (100%) */}
                <div className="w-full h-1 bg-brand-800">
                    <div className="h-full bg-emerald-500 w-full shadow-[0_0_10px_rgba(16,185,129,0.5)]"></div>
                </div>
            </div>

            <main id="main-content" tabIndex={-1} className="flex-grow pt-24 pb-20 px-4 sm:px-6 relative overflow-hidden">
                {/* Background Ambient Glow */}
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none"></div>

                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-start relative z-10">

                    {/* Left Column: Value Stack */}
                    <div className="lg:sticky lg:top-32 space-y-8">

                        {/* Approval Badge */}
                        <Badge variant="inverse" className="gap-2 border-emerald-400/40 px-4 py-2 text-sm font-bold uppercase tracking-wider text-emerald-300">
                            <CheckCircle2 aria-hidden="true" />
                            {t("approved")}
                        </Badge>

                        <div className="space-y-4">
                            <h1 className="text-4xl md:text-5xl font-bold text-white font-heading leading-tight">
                                {t.rich("unlocked", { highlight: text => <span className="text-emerald-500">{text}</span> })}
                            </h1>
                            <p className="text-brand-200 text-lg leading-relaxed">
                                {t.rich("discovery", { strong: text => <strong>{text}</strong> })}
                            </p>
                        </div>

                        {/* Travel Incentive Card (Critical) */}
                        <div className="relative group rounded-2xl p-[2px] bg-gradient-to-r from-gold-500/20 via-gold-400/40 to-gold-500/20">
                            <div className="absolute inset-0 bg-gold-400/10 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

                            <div className="relative bg-brand-900 rounded-2xl p-6 md:p-8 overflow-hidden">
                                {/* Background Pattern */}
                                <div className="absolute top-0 right-0 w-32 h-32 bg-gold-500/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>

                                {/* Badge */}
                                <Badge variant="accent" className="mb-4 border-gold-400 bg-gold-400 px-3 py-1 font-bold uppercase tracking-wider text-brand-950">
                                    {t("bonus")}
                                </Badge>

                                <div className="flex items-start gap-4 mb-4">
                                    <div className="w-12 h-12 rounded-xl bg-brand-800 border border-brand-700 flex items-center justify-center shrink-0 text-gold-400">
                                        <Palmtree className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-bold text-white font-heading mb-1">
                                            {t("stay")}
                                        </h3>
                                        <p className="text-sm text-brand-300">
                                            {t("destinations")}
                                        </p>
                                    </div>
                                </div>

                                <p className="text-brand-200 text-sm leading-relaxed border-t border-brand-800 pt-4 mt-2">
                                    {t("incentive")} <span className="text-gold-400 italic">{t("constructionEligibility")}</span>
                                </p>
                            </div>
                        </div>

                        {/* Checklist */}
                        <div className="space-y-3 pt-4">
                            <p className="text-xs font-bold uppercase tracking-widest text-brand-400 mb-2">
                                {t("next")}
                            </p>
                            {[
                                t("constructionStep1"),
                                t("constructionStep2"),
                                t("constructionStep3")
                            ].map((item, i) => (
                                <div key={i} className="flex items-start gap-3">
                                    <div className="w-5 h-5 rounded-full bg-brand-800 flex items-center justify-center shrink-0 mt-0.5 border border-brand-700">
                                        <span className="text-emerald-500 text-xs font-bold">{i + 1}</span>
                                    </div>
                                    <span className="text-brand-200 text-sm">{item}</span>
                                </div>
                            ))}
                        </div>

                    </div>

                    {/* Right Column: Calendar */}
                    <div className="relative w-full min-h-[700px] h-full">
                        {/* Glass Container */}
                        <div className="w-full h-full bg-slate-900/50 backdrop-blur-md border border-slate-800 rounded-2xl overflow-hidden shadow-2xl relative">

                            {/* Calendar Header inside enclosure */}
                            <div className="bg-brand-800/80 p-4 border-b border-brand-700 flex items-center justify-between">
                                <span className="text-sm font-bold text-white flex items-center gap-2">
                                    <Calendar className="w-4 h-4 text-emerald-500" />
                                    {t("calendar")}
                                </span>
                                <div className="flex gap-1">
                                    <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                    <span className="w-2 h-2 rounded-full bg-yellow-500"></span>
                                    <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                </div>
                            </div>

                            {/* GHL Calendar Embed */}
                            <div className="w-full h-[calc(100%-50px)] bg-white">
                                <BookingCalendar src="https://link.agent-crm.com/widget/booking/18TmANwweAsRQRF1Gyhr" />
                            </div>

                        </div>
                    </div>

                </div>
            </main>

            {/* Simplified Footer */}
            <footer className="py-8 text-center text-brand-500 text-xs border-t border-brand-800 bg-brand-900 relative z-10">
                <p>&copy; {new Date().getFullYear()} Union National Tax. {t("rights")}</p>
            </footer>
        </div>
    );
}
