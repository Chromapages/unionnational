import { AnalysisLanding, analysisMetadata, type AnalysisPageProps } from "@/components/tax-analysis/AnalysisLanding";

export async function generateMetadata({ params }: AnalysisPageProps) {
    return analysisMetadata("hospitality", (await params).locale);
}

export default async function TaxAnalysisPage({ params }: AnalysisPageProps) {
    return <AnalysisLanding slug="hospitality" locale={(await params).locale} />;
}
