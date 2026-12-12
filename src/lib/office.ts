import { z } from "zod";

type Locale = "en" | "es";
const approvedAddress = { street: "285 E 950 S", city: "Orem", state: "UT", zip: "84058" };

function formatAddress({ street, city, state, zip }: typeof approvedAddress) {
    return `${street}, ${city}, ${state} ${zip}`;
}

// Owner-approved public details (TASKS.md, WEB-INT-05).
export function defaultOffice(locale: Locale, preview = false) {
    return {
        phone: "(385) 425-5410",
        phoneHref: "tel:+13854255410",
        email: "hello@unionnationaltax.com",
        officeAddress: approvedAddress,
        address: formatAddress(approvedAddress),
        hours: !preview ? "" : locale === "es" ? "Lunes a viernes, de 10 a. m. a 5 p. m." : "Monday through Friday, 10 a.m. to 5 p.m.",
    };
}

export type Office = ReturnType<typeof defaultOffice>;

const text = z.string().trim().min(1).max(120).regex(/^[^<>\p{Cc}]+$/u);
const addressSchema = z.object({
    street: text,
    // Approved service area copy identifies Orem as the only office.
    city: z.literal("Orem"),
    state: z.literal("UT"),
    zip: z.string().regex(/^\d{5}(-\d{4})?$/),
});
const hoursSchema = z.array(z.object({ day: text, hours: text })).min(1).max(7);
const emailSchema = z.string().trim().email().max(254).regex(/^[^%?#]+$/);
const phoneSchema = z.string().trim().regex(/^(?:\+?1[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}$/);

export function resolveOffice(locale: Locale,
    site?: { contactDetailsVerified?: unknown; phone?: unknown; email?: unknown; address?: unknown; businessHours?: unknown } | null,
    contact?: { contactPhone?: unknown; contactEmail?: unknown; officeAddress?: unknown; officeHours?: unknown } | null,
): Office {
    const fallback = defaultOffice(locale);
    if (site?.contactDetailsVerified !== true) return fallback;

    const phone = phoneSchema.safeParse(site.phone).data ?? phoneSchema.safeParse(contact?.contactPhone).data ?? fallback.phone;
    const email = emailSchema.safeParse(site.email).data ?? emailSchema.safeParse(contact?.contactEmail).data ?? fallback.email;
    const officeAddress = addressSchema.safeParse(site.address).data ?? addressSchema.safeParse(contact?.officeAddress).data ?? fallback.officeAddress;
    const schedule = hoursSchema.safeParse(site.businessHours).data ?? hoursSchema.safeParse(contact?.officeHours).data;
    return {
        phone,
        phoneHref: `tel:+1${phone.replace(/\D/g, "").slice(-10)}`,
        email,
        officeAddress,
        address: formatAddress(officeAddress),
        hours: schedule?.map(({ day, hours }) => `${day}, ${hours}`).join(" · ") ?? fallback.hours,
    };
}
