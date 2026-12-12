import { z } from "zod";

const segment = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const text = z.string().regex(/\S/);
export const areaSchema = z.object({
    key: segment,
    locale: z.enum(["en", "es"]),
    slug: segment,
    kind: z.enum(["county", "city", "combined"]),
    name: text, county: text, title: text, description: text,
    heading: text, intro: text, localHeading: text, localText: text,
    cities: z.array(text).default([]),
    nearby: z.array(segment).default([]),
    faqs: z.array(z.object({ question: text, answer: text })).min(1),
    industry: z.object({
        label: text,
        path: z.string().regex(/^\/industries\/(construction|restaurants|e-commerce|real-estate)$/),
    }).optional(),
    resource: z.object({
        label: text,
        url: z.string().url().regex(/^https:\/\/[a-z0-9.-]+\.gov(?:\/|$)/i),
    }).optional(),
}).refine(area => isAreaSlug(area.locale, area.slug) && !area.nearby.includes(area.key));

export type Area = z.infer<typeof areaSchema>;
type Locale = Area["locale"];

export const officeAddress = { street: "285 E 950 S", city: "Orem", state: "UT", zip: "84058" };
export const areaOffice = {
    address: `${officeAddress.street}, ${officeAddress.city}, ${officeAddress.state} ${officeAddress.zip}`,
    phone: "(385) 425-5410",
    phoneHref: "tel:+13854255410",
};

export function isAreaSlug(locale: Locale, slug: string) {
    return slug.startsWith(locale === "es" ? "servicios-de-impuestos-" : "tax-services-");
}

export const directorySlug = (locale: Locale) => locale === "es" ? "areas-de-servicio" : "areas-we-serve";
export const directoryPath = (locale: Locale) => `/${locale}/${directorySlug(locale)}`;
export const areaPath = (area: Area) => `/${area.locale}/${area.slug}`;

export function areaLanguages(areas: Area[], key?: string): Record<string, string> {
    return Object.fromEntries(areas.filter(area => !key || area.key === key).map(area =>
        [area.locale, key ? areaPath(area) : directoryPath(area.locale)]
    ));
}
