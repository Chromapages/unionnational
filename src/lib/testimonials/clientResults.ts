import { isGoogleReviewUrl } from "./googleReviewUrl";

export type CaseStudyResult = {
    id: string;
    format: "case-study";
    eyebrowLabel: string;
    before: string;
    after: string;
    outcome: string;
};

type QuoteAttribution =
    | { kind: "googleReview"; url: string; isSpanishTranslation: boolean }
    | { kind: "client"; role: string; company: string }
    | { kind: "verifiedClient" };

export type QuoteResult = {
    id: string;
    format: "quote";
    order: number;
    quoteText: string;
    name: string;
    attribution: QuoteAttribution;
};

export type ClientResult = CaseStudyResult | QuoteResult;

export type ClientResultSource = {
    _id?: string;
    format?: "case-study" | "quote";
    displayOrder?: number;
    isFeatured?: boolean;
    eyebrowLabel?: string;
    before?: string;
    after?: string;
    outcome?: string;
    quote?: string;
    isSpanishTranslation?: boolean;
    clientName?: string;
    clientTitle?: string;
    clientCompany?: string;
    verifiedClient?: boolean;
    googleReviewUrl?: string;
};

type Translate = (key: string) => string;

const hasText = (value: unknown): value is string => typeof value === "string" && Boolean(value.trim());

function quoteAttribution(source: ClientResultSource): QuoteAttribution | undefined {
    if (isGoogleReviewUrl(source.googleReviewUrl)) {
        return { kind: "googleReview", url: source.googleReviewUrl, isSpanishTranslation: source.isSpanishTranslation === true };
    }
    if (hasText(source.clientTitle) && hasText(source.clientCompany)) {
        return { kind: "client", role: source.clientTitle, company: source.clientCompany };
    }
    if (source.verifiedClient === true) return { kind: "verifiedClient" };
}

const fallbackFeaturedCaseStudy = (t: Translate): CaseStudyResult => ({
    id: "michael-torres",
    format: "case-study",
    eyebrowLabel: t("featuredResult"),
    before: "Reactive tax filing and an unclear entity structure.",
    after: "An S-Corp plan and proactive quarterly strategy.",
    outcome: "Clearer tax decisions and a defined path to reduce avoidable burden.",
});

const isCompleteCaseStudy = (source: ClientResultSource) =>
    hasText(source.clientName) && hasText(source.before) && hasText(source.after) && hasText(source.outcome);

export const getClientResults = (t: Translate, sources: readonly ClientResultSource[] | null = []): ClientResult[] => {
    const records = sources ?? [];
    const caseStudies = records
        .filter((source) => source.format === "case-study" && isCompleteCaseStudy(source))
        .sort((left, right) => Number(right.verifiedClient) - Number(left.verifiedClient)
            || (left.displayOrder ?? Number.MAX_SAFE_INTEGER) - (right.displayOrder ?? Number.MAX_SAFE_INTEGER));
    const featured = caseStudies.find((source) => source._id && source.isFeatured) ?? caseStudies[0];
    const featuredCaseStudy: CaseStudyResult = featured ? {
        id: featured._id || featured.clientName!,
        format: "case-study",
        eyebrowLabel: featured.eyebrowLabel || t("featuredResult"),
        before: featured.before!,
        after: featured.after!,
        outcome: featured.outcome!,
    } : fallbackFeaturedCaseStudy(t);

    const quotes = records.flatMap<QuoteResult>((source) => {
        if (source.format === "case-study" || !hasText(source.quote) || !hasText(source.clientName)) return [];
        const attribution = quoteAttribution(source);
        return attribution ? [{
            id: source._id || source.clientName,
            format: "quote",
            order: source.displayOrder ?? Number.MAX_SAFE_INTEGER,
            quoteText: source.quote,
            name: source.clientName,
            attribution,
        }] : [];
    }).sort((left, right) => left.order - right.order);

    return [featuredCaseStudy, ...quotes];
};
