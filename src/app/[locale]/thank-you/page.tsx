import { CheckCircle2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { Link } from "@/i18n/navigation";
import type { Metadata } from "next";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { Button } from "@/components/ui/Button";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "ThankYou" });

    return {
        title: t("title"),
        description: t("description"),
        alternates: localizedAlternates(locale, "/thank-you"),
    };
}

export default async function ThankYouPage() {
    const t = await getTranslations("ThankYou");

    return (
        <>
            <HeaderWrapper />
            <main id="main-content" tabIndex={-1} className="bg-brand-500 px-4 py-12 text-white sm:px-6 sm:py-16">
                <div className="mx-auto max-w-3xl">
                    <CheckCircle2 className="size-16 text-gold-500" aria-hidden="true" />
                    <p className="mt-6 font-heading text-sm font-semibold text-gold-300">{t("badge")}</p>
                    <h1 className="mt-3 font-heading text-3xl font-bold text-balance sm:text-4xl">{t("title")}</h1>
                    <p className="mt-4 text-base leading-relaxed text-brand-50 sm:text-lg">{t("description")}</p>

                    <section aria-labelledby="thank-you-next-heading" className="mt-8 border-t border-gold-500/40 pt-6">
                        <h2 id="thank-you-next-heading" className="font-heading text-xl font-semibold">{t("whatToExpectTitle")}</h2>
                        <ol className="mt-4 space-y-4">
                            {(["step1", "step2", "step3"] as const).map((step) => (
                                <li key={step} className="flex items-start gap-3 text-base leading-relaxed text-brand-50">
                                    <CheckCircle2 className="mt-1 size-5 shrink-0 text-gold-300" aria-hidden="true" />
                                    <span className="min-w-0">{t(step)}</span>
                                </li>
                            ))}
                        </ol>
                    </section>

                    <div className="mt-8 flex flex-wrap gap-4">
                        <Button asChild unstyled><Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-full bg-gold-500 px-6 py-3 text-center font-heading font-semibold text-brand-950 hover:bg-gold-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-300">
                            {t("returnHome")}
                        </Link></Button>
                        <Button asChild unstyled><Link href="/hub" className="inline-flex min-h-11 items-center justify-center rounded-full border border-gold-500 px-6 py-3 text-center font-heading font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-300">
                            {t("exploreHub")}
                        </Link></Button>
                    </div>
                </div>
            </main>
            <Footer />
        </>
    );
}
