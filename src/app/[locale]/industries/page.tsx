import { IndustryListSchema } from "@/components/hub/GuideDirectory";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { IndustriesDesktopExperience } from "@/components/industries/IndustriesDesktopExperience";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { MetaReviewedPage } from "@/components/seo/MetaReviewedPage";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "IndustriesMobile" });
    return {
        title: `${t("pageTitle")} | Union National Tax`,
        description: t("intro"),
        alternates: localizedAlternates(locale, "/industries"),
    };
}

export default async function IndustriesHubPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const body = (
        <div className="min-h-dvh bg-surface xl:bg-[#05352f] flex flex-col font-sans text-brand-900 antialiased selection:bg-gold-500 selection:text-white overflow-x-hidden">
            <HeaderWrapper />

            <main id="main-content" tabIndex={-1} className="flex-1">
                <IndustryListSchema locale={locale} />
                <IndustriesDesktopExperience />
            </main>

            <Footer bookingCta />
        </div>
    );
    return <MetaReviewedPage pathname={`/${locale}/industries`} content={{ locale, copy: process.env.NEXT_PUBLIC_META_INDUSTRY_COPY_HASH }}>{body}</MetaReviewedPage>;
}
