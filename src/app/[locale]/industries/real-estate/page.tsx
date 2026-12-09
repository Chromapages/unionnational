import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { MetaReviewedPage } from "@/components/seo/MetaReviewedPage";
import RealEstateIndustryClient from "./RealEstateIndustryClient";
import { Metadata } from "next";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await props.params;
    const baseUrl = "https://unionnationaltax.com";
    return {
        title: "Real Estate Wealth Architect | Union National Tax",
        description: "Sophisticated tax strategy and financial leadership for real estate investors and developers. Unlock equity via cost segregation and 1031 exchanges.",
        openGraph: {
            images: [`${baseUrl}/images/og-real-estate.png`],
        },
        alternates: localizedAlternates(locale, "/industries/real-estate"),
    };
}

export default async function RealEstateIndustryPage(props: { params: Promise<{ locale: string }> }) {
    const { locale } = await props.params;
    const body = (
        <div className="min-h-screen bg-surface flex flex-col font-sans text-brand-900 antialiased selection:bg-gold-500 selection:text-white overflow-x-hidden">
            <HeaderWrapper />
            <main id="main-content" tabIndex={-1}>
                <RealEstateIndustryClient />
            </main>
            <Footer />
        </div>
    );

    if (locale !== "en") return body;
    return <MetaReviewedPage pathname="/en/industries/real-estate" content={{ locale, copy: process.env.NEXT_PUBLIC_META_INDUSTRY_COPY_HASH }}>{body}</MetaReviewedPage>;
}
