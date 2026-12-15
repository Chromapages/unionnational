import { INDUSTRY_VERTICALS_QUERY } from "@/sanity/lib/queries";
import { sanityFetch } from "@/sanity/lib/live";
import { GuideDirectory } from "@/components/hub/GuideDirectory";
import { HubHero } from "@/components/hub/HubHero";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { MetaReviewedPage } from "@/components/seo/MetaReviewedPage";
import { Metadata } from "next";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";

export const revalidate = 60;

function guideCopy(locale: string) {
    return locale === "es"
        ? { title: "Planificación fiscal por sector", description: "Explore servicios fiscales y financieros para constructoras, restaurantes, inversionistas inmobiliarios y tiendas en línea." }
        : { title: "Tax planning by industry", description: "Explore tax planning and financial services for construction companies, restaurants, real estate investors and online businesses." };
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const { title, description } = guideCopy(locale);
    return {
        title: `${title} | Union National Tax`,
        description,
        alternates: localizedAlternates(locale, "/hub/industries"),
    };
}

export default async function IndustriesPage(props: { params: Promise<{ locale: string }> }) {
    const { locale } = await props.params;

    const { data: industries } = await sanityFetch({
        query: INDUSTRY_VERTICALS_QUERY,
        params: { locale },
    });


    const { title, description } = guideCopy(locale);
    const body = (
        <main id="main-content" tabIndex={-1} className="bg-surface min-h-screen">
            <HeaderWrapper />
            <HubHero
                title={title}
                subtitle={description}
                industryIndex={true}
                industryVerticals={industries || []}
            >
                <GuideDirectory locale={locale} />
            </HubHero>
            <Footer />
        </main>
    );

    if (locale !== "en") return body;
    return (
        <MetaReviewedPage pathname="/en/hub/industries" content={industries} excluded={!industries}>
            {body}
        </MetaReviewedPage>
    );
}
