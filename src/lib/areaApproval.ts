import type { Area } from "./areas";

// Bind the editor's attestation to public fields only, ignoring Sanity revisions and array IDs.
export function areaSnapshot(area: Partial<Area>): string {
    return JSON.stringify([
        area.key, area.locale, area.slug, area.kind, area.name, area.county,
        area.title, area.description, area.heading, area.intro, area.localHeading, area.localText,
        area.cities ?? [], area.nearby ?? [],
        Array.isArray(area.faqs) ? area.faqs.map(item => [item?.question, item?.answer]) : [],
        area.industry?.label, area.industry?.path, area.resource?.label, area.resource?.url,
    ]);
}

export function isAreaApproved(area: Area, approval: unknown): boolean {
    return typeof approval === "string" && approval === areaSnapshot(area);
}
