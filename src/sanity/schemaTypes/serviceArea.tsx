import { Button } from "@sanity/ui";
import { defineArrayMember, defineField, defineType, set, unset, useFormValue, type TextInputProps } from "sanity";
import { areaSnapshot, isAreaApproved } from "../../lib/areaApproval";
import { areaSchema } from "../../lib/areas";

function ApprovalInput({ value, onChange, readOnly, elementProps }: TextInputProps) {
    const area = areaSchema.safeParse(useFormValue([]));
    if (!area.success && !value) return <p>Complete the area before recording approval.</p>;
    const stale = value && (!area.success || !isAreaApproved(area.data, value));
    return (
        <Button
            type="button"
            id={elementProps.id}
            ref={elementProps.ref}
            onFocus={elementProps.onFocus}
            onBlur={elementProps.onBlur}
            aria-describedby={elementProps["aria-describedby"]}
            disabled={readOnly}
            tone={value ? "caution" : "primary"}
            text={stale ? "Remove outdated approval" : value ? "Remove recorded approval" : "Record Jason’s approval for this version"}
            onClick={() => onChange(value || !area.success ? unset() : set(areaSnapshot(area.data)))}
        />
    );
}

const keyPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const line = (name: string, title: string) => defineField({
    name, title, type: "string", validation: rule => rule.required().regex(/\S/),
});
const paragraph = (name: string, title: string) => defineField({
    name, title, type: "text", rows: 3, validation: rule => rule.required().regex(/\S/),
});

export const serviceArea = defineType({
    name: "serviceArea",
    title: "Service Area",
    type: "document",
    preview: { select: { title: "name", subtitle: "slug" } },
    validation: rule => rule.custom(async (document, context) => {
        if (!document?.locale || !document.key || !document.slug) return true;
        const id = document._id.replace(/^drafts\./, "");
        try {
            const duplicate = await context.getClient({ apiVersion: "2026-01-09" })
                .withConfig({ useCdn: false, perspective: "raw" })
                .fetch<boolean>(
                    'defined(*[_type == "serviceArea" && !(_id in $ids) && !(_id in path("versions.**")) && locale == $locale && (key == $key || slug == $slug)][0]._id)',
                    { ids: [id, "drafts." + id], locale: document.locale, key: document.key, slug: document.slug },
                );
            return duplicate ? "Another area in this language already uses this key or URL." : true;
        } catch {
            return "Could not verify the area key and URL. Retry before publishing.";
        }
    }),
    fields: [
        defineField({
            name: "locale", title: "Language", type: "string",
            options: { list: [{ title: "English", value: "en" }, { title: "Español", value: "es" }] },
            validation: rule => rule.required(),
        }),
        defineField({
            name: "key", title: "Area key", type: "string",
            description: "Keep this stable. Both translations use the same key, e.g. salt-lake-county.",
            validation: rule => rule.required().regex(keyPattern),
        }),
        defineField({
            name: "slug", title: "URL segment", type: "string",
            description: "Use tax-services-lehi or servicios-de-impuestos-lehi, without a slash.",
            validation: rule => rule.required().custom((slug, { document }) => {
                const prefix = document?.locale === "es" ? "servicios-de-impuestos-" : "tax-services-";
                return !slug || (slug.startsWith(prefix) && keyPattern.test(slug)) || "Use " + prefix + " followed by a lowercase place name with hyphens.";
            }),
        }),
        defineField({
            name: "kind", title: "Area type", type: "string",
            options: { list: ["county", "city", "combined"] },
            validation: rule => rule.required(),
        }),
        line("name", "Area name"),
        line("county", "County group in this language"),
        line("title", "Search title"),
        paragraph("description", "Search description"),
        line("heading", "Main heading"),
        paragraph("intro", "Introduction"),
        line("localHeading", "Local section heading"),
        paragraph("localText", "What local business owners need to know"),
        defineField({
            name: "cities", title: "Cities served", type: "array",
            of: [defineArrayMember({ type: "string" })],
            validation: rule => rule.unique().custom(names =>
                !names || names.every(name => typeof name === "string" && name.trim()) || "City names cannot be blank."),
        }),
        defineField({
            name: "nearby", title: "Nearby area keys", type: "array",
            description: "Only available pages in this language will be linked.",
            of: [defineArrayMember({ type: "string" })],
            validation: rule => rule.unique().custom((keys, { document }) => {
                if (keys?.includes(document?.key)) return "An area cannot link to itself.";
                return !keys || keys.every(key => typeof key === "string" && keyPattern.test(key)) || "Use lowercase area keys with hyphens.";
            }),
        }),
        defineField({
            name: "faqs", title: "Local questions", type: "array",
            of: [defineArrayMember({ type: "object", name: "areaQuestion", fields: [line("question", "Question"), paragraph("answer", "Answer")] })],
            validation: rule => rule.required().min(1),
        }),
        defineField({
            name: "industry", title: "Related industry", type: "object",
            fields: [
                line("label", "Link text"),
                defineField({
                    name: "path", title: "Industry page", type: "string",
                    options: { list: ["/industries/construction", "/industries/restaurants", "/industries/e-commerce", "/industries/real-estate"] },
                    validation: rule => rule.required(),
                }),
            ],
        }),
        defineField({
            name: "resource", title: "Official local resource", type: "object",
            fields: [
                line("label", "Link text"),
                defineField({
                    name: "url", title: "Government URL", type: "url",
                    validation: rule => rule.required().uri({ scheme: ["https"] }).custom(url =>
                        !!url && /^https:\/\/[a-z0-9.-]+\.gov(?:\/|$)/i.test(url) || "Use an official HTTPS .gov page."),
                }),
            ],
        }),
        defineField({
            name: "approval", title: "Editorial approval", type: "text",
            description: "Review this exact language version privately with Jason before recording approval. Ask Eric for a local preview. Publishing separately requires Eric’s permission.",
            components: { input: ApprovalInput },
            validation: rule => rule.required().custom((approval, { document }) => {
                const area = areaSchema.safeParse(document);
                if (!area.success) return "Check the area fields, including any optional links.";
                return isAreaApproved(area.data, approval) || "Jason’s approval is required for the current wording and links.";
            }),
        }),
    ],
});
