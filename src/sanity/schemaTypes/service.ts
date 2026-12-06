import { Briefcase } from "lucide-react";
import { defineField, defineType } from "sanity";
import { ACCENT_COLORS, AccentColorInput } from "../components/AccentColorInput";

const localizedMaxLength = (limit: number) => (value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return true;

    const overLimit = ["en", "es"].filter((locale) => {
        const translation = (value as Record<string, unknown>)[locale];
        return typeof translation === "string" && translation.length > limit;
    });

    return overLimit.length === 0
        ? true
        : `${overLimit.map((locale) => locale.toUpperCase()).join(" and ")} must be ${limit} characters or fewer.`;
};

const localizedQuestion = (value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return true;

    const invalidLocales = ["en", "es"].filter((locale) => {
        const question = (value as Record<string, unknown>)[locale];
        return typeof question === "string" && question.trim().length > 0 && !question.trim().endsWith("?");
    });

    return invalidLocales.length === 0
        ? true
        : `${invalidLocales.map((locale) => locale.toUpperCase()).join(" and ")} question text must end with a question mark.`;
};

export const service = defineType({
    name: "service",
    title: "Service",
    type: "document",
    icon: Briefcase,
    groups: [
        { name: "content", title: "Content" },
    ],
    fields: [
        defineField({
            name: "title",
            title: "Title",
            type: "localizedString",
            group: "content",
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: "slug",
            title: "Slug",
            type: "slug",
            group: "content",
            options: {
                source: "title",
                maxLength: 96,
            },
            validation: (Rule) => Rule.required(),
        }),
        // Hero configuration comes first so editors can complete the above-the-fold experience first.
        defineField({ name: "heroHeadline", title: "Hero Headline", type: "localizedString", group: "content", description: "Full H1 shown in the service-page hero. Keep each translation concise enough for two lines on mobile.", validation: (Rule) => Rule.required().custom(localizedMaxLength(96)) }),
        defineField({
            name: "keyBenefit",
            title: "Hero Subheadline (Single Core Benefit)",
            type: "localizedString",
            group: "content",
            description: "The supporting hero statement below the headline. State the single most compelling visitor outcome; do not use comparison-table copy.",
            validation: (Rule) => Rule.required().custom(localizedMaxLength(180)),
        }),
        defineField({
            name: "heroCta", title: "Hero Primary CTA", type: "object", group: "content",
            fields: [
                { name: "label", title: "Label", type: "localizedString", validation: (Rule) => Rule.required().custom(localizedMaxLength(40)) },
                {
                    name: "href",
                    title: "Destination (for example, /contact)",
                    type: "string",
                    description: "Use /contact for the standard strategy-call CTA, another internal path beginning with /, or an HTTPS URL.",
                    initialValue: "/contact",
                    validation: (Rule) => Rule.required().custom((value) => typeof value !== "string" || value.startsWith("/") || value.startsWith("https://") || "Use an internal path such as /contact or an HTTPS URL."),
                },
            ], validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: "heroSecondaryCta", title: "Hero Secondary CTA", type: "object", group: "content",
            fields: [
                { name: "label", title: "Label", type: "localizedString", validation: (Rule) => Rule.required().custom(localizedMaxLength(40)) },
                {
                    name: "anchorTarget",
                    title: "Anchor Target (for example, #included)",
                    type: "string",
                    description: "Use #included for the standard details jump link, or another valid in-page anchor beginning with #.",
                    initialValue: "#included",
                    validation: (Rule) => Rule.required().regex(/^#[-a-zA-Z0-9_]+$/, { name: "in-page anchor" }),
                },
            ],
        }),
        defineField({
            name: "shortDescription",
            title: "Short Description",
            type: "localizedText",
            group: "content",
            description: "Usado en tarjetas y vistas previas.",
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: "icon",
            title: "Icon Name",
            type: "string",
            group: "content",
            description: "Lucide icon name (e.g., 'Notebook', 'BarChart3').",
            options: {
                list: [
                    { title: "Notebook (Bookkeeping)", value: "Notebook" },
                    { title: "Bar Chart (CFO)", value: "BarChart3" },
                    { title: "Building (S-Corp)", value: "Building2" },
                    { title: "Line Chart (Consulting)", value: "LineChart" },
                    { title: "File Check (Filing)", value: "FileCheck" },
                    { title: "Rocket (Formation)", value: "Rocket" },
                    { title: "Briefcase (General)", value: "Briefcase" },
                ],
            },
        }),
        defineField({
            name: "features",
            title: "Key Features",
            type: "array",
            of: [{ type: "localizedString" }],
            group: "content",
            validation: (Rule) => Rule.min(3).max(12),
        }),
        defineField({
            name: "category",
            title: "Category",
            type: "string",
            group: "content",
            options: {
                list: [
                    { title: "Tax Strategy", value: "Tax Strategy" },
                    { title: "Financial Control", value: "Financial Control" },
                    { title: "Specialized Advisory", value: "Specialized Advisory" },
                    { title: "Compliance Support", value: "Compliance Support" },
                ],
            },
            initialValue: "Tax Strategy",
        }),
        defineField({
            name: "pricingOffers",
            title: "Shared Pricing Offers",
            type: "array",
            of: [{ type: "reference", to: [{ type: "pricingTier" }] }],
            group: "content",
            description: "Ordered offer references used by service cards and details.",
            validation: (Rule) => Rule.unique(),
        }),
        defineField({
            name: "isPopular",
            title: "Is Popular/Featured?",
            type: "boolean",
            group: "content",
            initialValue: false,
        }),
        defineField({
            name: "showInOutcomes",
            title: "Show in Homepage Outcomes",
            type: "boolean",
            group: "content",
            description: "Controls whether this service appears in the homepage outcomes grid.",
            initialValue: true,
        }),
        defineField({
            name: "outcomesOrder",
            title: "Homepage Outcomes Order",
            type: "number",
            group: "content",
            description: "Controls this card's position in the homepage outcomes grid (1–6).",
            validation: (Rule) => Rule.integer().min(1).max(6),
        }),
        defineField({
            name: "isFlagship",
            title: "Homepage Flagship Service",
            type: "boolean",
            group: "content",
            description: "Displays the Recommended badge on this service's homepage outcomes card.",
            initialValue: false,
        }),
        defineField({
            name: "accentColor",
            title: "Accent Color",
            type: "string",
            group: "content",
            description: "Choose an approved brand accent. Custom colors are intentionally unavailable.",
            options: {
                list: [...ACCENT_COLORS],
            },
            components: { input: AccentColorInput },
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: "faq",
            title: "FAQ",
            type: "array",
            of: [
                {
                    type: "object",
                    fields: [
                        { name: "question", type: "localizedString", title: "Question", validation: (Rule) => Rule.required().custom(localizedQuestion) },
                        { name: "answer", type: "localizedText", title: "Answer" },
                    ],
                },
            ],
            group: "content",
            validation: (Rule) => Rule.min(3).max(6),
            initialValue: [
                {
                    question: { en: "How is this different from my current CPA?", es: "¿En qué se diferencia esto de mi CPA actual?" },
                    answer: { en: "Most CPAs are generalists who react to your data once a year. We are construction specialists who proactively plan your strategy every month.", es: "La mayoría de los CPAs son generalistas que reaccionan a sus datos una vez al año. Nosotros somos especialistas en construcción que planifican proactivamente su estrategia cada mes." }
                }
            ]
        }),
    ],
    preview: {
        select: {
            title: "title.en",
            subtitle: "shortDescription.en",
        },
    },
});
