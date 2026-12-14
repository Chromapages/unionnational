import { getTranslations } from "next-intl/server";
import ApplicationForm from "./ApplicationForm";
import { Metadata } from "next";
import Link from "next/link";
import { X } from "lucide-react";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { Button } from "@/components/ui/Button";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "IndustryFlow" });
    return {
        title: t("constructionApplyTitle"),
        description: t("constructionApplyDescription"),
        alternates: localizedAlternates(locale, "/construction/apply"),
    };
}

export default async function ConstructionApplicationPage(props: { params: Promise<{ locale: string }> }) {
    const { locale } = await props.params;
    const t = await getTranslations({ locale, namespace: "IndustryFlow" });
    return (
        <div className="min-h-screen bg-brand-900 font-sans selection:bg-emerald-500 selection:text-white flex flex-col">

            {/* Simple Header for Funnel Focus */}
            <div className="w-full border-b border-brand-800 bg-brand-900/90 backdrop-blur-sm fixed top-0 z-50">
                <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-16 flex items-center justify-between gap-2">
                    <span className="font-heading font-bold text-white text-sm sm:text-lg tracking-wide">
                        Union National Tax <span className="text-emerald-500">{t("construction")}</span>
                    </span>
                    <div className="flex items-center gap-2 sm:gap-4">
                        <span className="text-xs font-bold uppercase sm:tracking-widest text-brand-300">
                            {t("stepApply")}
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
                {/* Progress Bar */}
                <div className="w-full h-1 bg-brand-800">
                    <div className="h-full bg-emerald-500 w-[66%] shadow-[0_0_10px_rgba(16,185,129,0.5)]"></div>
                </div>
            </div>

            <main id="main-content" tabIndex={-1} className="flex-grow flex items-center justify-center pt-24 pb-20 px-4 sm:px-6 relative overflow-hidden">
                {/* Background Ambient Glow */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none"></div>

                <div className="w-full max-w-2xl relative z-10">

                    {/* Form Container */}
                    <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-[2rem] shadow-2xl overflow-hidden">

                        {/* Header Section */}
                        <div className="bg-slate-900/80 border-b border-slate-800 p-8 sm:p-10 text-center">
                            <h1 className="text-2xl sm:text-3xl font-bold text-white font-heading mb-3">
                                {t("constructionQualify")}
                            </h1>
                            <p className="text-brand-200 text-lg">
                                {t("constructionCapacity")}
                            </p>
                        </div>

                        {/* Form Section */}
                        <div className="p-8 sm:p-10">
                            <ApplicationForm />
                        </div>
                    </div>

                    {/* Trust Indicators */}
                    <div className="mt-8 flex justify-center items-center gap-8 opacity-50 grayscale hover:grayscale-0 transition-all duration-500">
                        {/* Simple text or logos can go here if needed, keeping it clean for now */}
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
