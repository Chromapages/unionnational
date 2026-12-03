import "server-only";
import { createHash } from "node:crypto";
import { draftMode } from "next/headers";
import type { ReactNode } from "react";
import { MetaReviewedBoundary } from "@/components/seo/MetaReviewedBoundary";
import { getMetaClientConfig, isMetaPageApproved } from "@/lib/analytics/meta-config";

type MetaReviewedPageProps = {
    pathname: string;
    content?: unknown;
    excluded?: boolean;
    children: ReactNode;
};

export function MetaReviewedPage({ pathname, content, excluded, children }: MetaReviewedPageProps) {
    const config = getMetaClientConfig();
    if (!config?.approvedPageKeys.some((key) => key === pathname)) return children;
    if (excluded) return <MetaReviewedBoundary pathname={pathname} approved={false}>{children}</MetaReviewedBoundary>;
    return <MetaReviewProof pathname={pathname} content={content}>{children}</MetaReviewProof>;
}

async function MetaReviewProof({ pathname, content, children }: Omit<MetaReviewedPageProps, "excluded">) {
    const { isEnabled } = await draftMode();
    let approved = false;
    if (!isEnabled) {
        const json = JSON.stringify(content);
        const digest = json === undefined ? undefined : createHash("sha256").update(json, "utf8").digest("hex");
        approved = isMetaPageApproved(pathname, digest);
    }
    return <MetaReviewedBoundary pathname={pathname} approved={approved}>{children}</MetaReviewedBoundary>;
}
