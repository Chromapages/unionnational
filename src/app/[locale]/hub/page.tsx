import { PLAYBOOKS_QUERY, INDUSTRY_VERTICALS_QUERY } from "@/sanity/lib/queries";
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
        ? { title: "Guías fiscales para negocios", description: "Encuentre artículos sobre impuestos, recursos de contabilidad y orientación financiera para su negocio." }
        : { title: "Business tax guides and resources", description: "Find tax planning articles, bookkeeping resources and financial guidance for your business." };
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const { title, description } = guideCopy(locale);
    return {
        title: `${title} | Union National Tax`,
        description,
        alternates: localizedAlternates(locale, "/hub"),
    };
}

export default async function HubPage(props: { params: Promise<{ locale: string }> }) {
    const { locale } = await props.params;

    const [{ data: allPlaybooks }, { data: industries }] = await Promise.all([
        sanityFetch({ query: PLAYBOOKS_QUERY, params: { locale } }),
        sanityFetch({ query: INDUSTRY_VERTICALS_QUERY, params: { locale } }),
    ]);

    const featuredPlaybooks = allPlaybooks?.filter((p: { isFeatured: boolean }) => p.isFeatured).slice(0, 3) || [];
    const displayIndustries = industries || [];

    const { title, description } = guideCopy(locale);
    const body = (
        <main id="main-content" tabIndex={-1} className="bg-surface min-h-screen">
            <HeaderWrapper />
            <HubHero
                title={title}
                subtitle={description}
                industryIndex={false}
                featuredPlaybooks={featuredPlaybooks}
                industryVerticals={displayIndustries}
            >
                <GuideDirectory locale={locale} />
            </HubHero>
            <Footer />
        </main>
    );

    if (locale !== "en") return body;
    return (
        <MetaReviewedPage pathname="/en/hub" content={{ featuredPlaybooks, industries: displayIndustries }} excluded={!allPlaybooks || !industries}>
            {body}
        </MetaReviewedPage>
    );
}
