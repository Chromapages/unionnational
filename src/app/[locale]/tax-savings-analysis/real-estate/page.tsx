import { AnalysisLanding, analysisMetadata, type AnalysisPageProps } from "@/components/tax-analysis/AnalysisLanding";

export async function generateMetadata({ params }: AnalysisPageProps) {
    return analysisMetadata("real-estate", (await params).locale);
}

export default async function TaxAnalysisPage({ params }: AnalysisPageProps) {
    return <AnalysisLanding slug="real-estate" locale={(await params).locale} />;
}
