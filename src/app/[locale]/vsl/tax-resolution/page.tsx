import { sanityFetch } from "@/sanity/lib/live";
import { VSL_PAGE_QUERY } from "@/sanity/lib/queries";
import TaxResolutionClient from "./TaxResolutionClient";
import type { Metadata } from "next";
import { campaignMetadata } from "@/components/vsl/campaigns";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    return campaignMetadata("tax-resolution", locale);
}

export default async function TaxResolutionPage(props: { params: Promise<{ locale: string }> }) {
    const params = await props.params;
    const locale = params.locale;

    const { data } = await sanityFetch({
        query: VSL_PAGE_QUERY,
        params: { slug: "vsl/tax-resolution", locale },
    });

    return <TaxResolutionClient data={data} locale={locale} />;
}
