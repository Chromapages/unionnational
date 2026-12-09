import "server-only";
import { createHash } from "node:crypto";
import { draftMode } from "next/headers";
import type { ReactNode } from "react";
import { MetaReviewedBoundary } from "@/components/seo/MetaReviewedBoundary";
import { getMetaClientConfig, isMetaPageApproved } from "@/lib/analytics/meta-config";
import { isMetaExpansionPageView, isMetaShopPath } from "@/lib/analytics/meta-page-policy";

type MetaReviewedPageProps = {
    pathname: string;
    content?: unknown;
    excluded?: boolean;
    cart?: boolean;
    children: ReactNode;
};

export function MetaReviewedPage({ pathname, content, excluded, cart, children }: MetaReviewedPageProps) {
    const config = getMetaClientConfig();
    const review = process.env.NODE_ENV === "development" && process.env.META_PRINT_REVIEW_DIGESTS === "true" &&
        (isMetaExpansionPageView(pathname) || isMetaShopPath(pathname));
    if (!config?.approvedPageKeys.some((key) => key === pathname) && !review) return children;
    if (excluded) return <MetaReviewedBoundary pathname={pathname} approved={false}>{children}</MetaReviewedBoundary>;
    return <MetaReviewProof pathname={pathname} content={content} cart={cart} review={review}>{children}</MetaReviewProof>;
}

async function MetaReviewProof({ pathname, content, cart, review, children }: Omit<MetaReviewedPageProps, "excluded"> & { review: boolean }) {
    const { isEnabled } = await draftMode();
    let approved = false;
    if (!isEnabled) {
        const json = JSON.stringify(content);
        const digest = json === undefined ? undefined : createHash("sha256").update(json, "utf8").digest("hex");
        if (review && digest) console.info(`Meta review ${pathname}: ${digest}`);
        approved = isMetaPageApproved(pathname, digest);
    }
    return <MetaReviewedBoundary pathname={pathname} approved={approved} cart={cart}>{children}</MetaReviewedBoundary>;
}
