import { cache } from "react";
import { client } from "./client";
import { areaSchema, type Area } from "@/lib/areas";
import { isAreaApproved } from "@/lib/areaApproval";
import { getEnv } from "@/lib/config/env";

export const previewAreas = process.env.NODE_ENV === "development" && process.env.UNT_AREA_PREVIEW === "1";

export function eligibleAreas(rows: unknown, preview = false): Area[] {
    if (!Array.isArray(rows)) return [];
    const areas: Area[] = [];
    for (const row of rows) {
        const result = areaSchema.safeParse(row);
        if (!result.success) continue;
        if (!preview && (!isAreaApproved(result.data, row.approval) ||
            row._id?.startsWith("drafts.") || row._id?.startsWith("versions."))) continue;
        areas.push(result.data);
    }
    // A conflicting slug or translation makes both documents ambiguous.
    return areas.filter(a => !areas.some(b => a !== b && a.locale === b.locale &&
        (a.slug === b.slug || a.key === b.key)));
}

const query = '*[_type == "serviceArea"] | order(name asc)';

export const publishedAreas = cache(async () => {
    const rows = await client.withConfig({ useCdn: false, perspective: "published" })
        .fetch(query, {}, { next: { revalidate: 300, tags: ["service-areas"] } });
    return eligibleAreas(rows);
});

export const getAreas = cache(async () => {
    if (!previewAreas) return publishedAreas();
    const { areaDrafts } = await import("@/data/areaDrafts");
    const token = getEnv("SANITY_AUTH_TOKEN");
    if (!token) return eligibleAreas(areaDrafts, true);
    const rows = await client.withConfig({ useCdn: false, perspective: "drafts", token })
        .fetch(query, {}, { cache: "no-store" });
    const drafts = eligibleAreas(rows, true);
    return [...drafts, ...eligibleAreas(areaDrafts, true).filter(a =>
        !rows.some((row: Area) => row.key === a.key && row.locale === a.locale))];
});
