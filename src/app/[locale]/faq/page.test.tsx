import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import FAQPage, { generateMetadata } from "./page";
import { createTranslator } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const currentLocale = vi.hoisted(() => ({ value: "en" }));
vi.mock("@/sanity/lib/live", () => ({ sanityFetch: async () => ({ data: [] }) }));
vi.mock("@/sanity/lib/queries", () => ({ FAQ_QUERY: "faq", SITE_SETTINGS_QUERY: "site", CONTACT_SETTINGS_QUERY: "contact" }));
vi.mock("next-intl/server", () => ({
    getLocale: async () => currentLocale.value,
    getTranslations: async ({ locale }: { locale: string }) => createTranslator({ locale, messages: locale === "es" ? es : en, namespace: "FAQPage" }),
}));
vi.mock("@/components/seo/FAQPageSchema", () => ({ FAQPageSchema: () => null }));
vi.mock("@/components/layout/HeaderWrapper", () => ({ HeaderWrapper: () => null }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));
vi.mock("@/components/faq/FAQList", () => ({ FAQList: () => null }));
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("next/link", () => ({ default: ({ children, ...props }: ComponentPropsWithoutRef<"a">) => <a {...props}>{children}</a> }));
vi.mock("@/i18n/navigation", () => ({
    Link: ({ href, children, ...props }: ComponentPropsWithoutRef<"a"> & { href: string }) => <a {...props} href={`/${currentLocale.value}${href}`}>{children}</a>,
}));

it.each(["en", "es"])("keeps the FAQ booking CTA in the %s booking journey", async locale => {
    currentLocale.value = locale;
    const page = await FAQPage({ params: Promise.resolve({ locale }) });
    render(page);
    const copy = (locale === "es" ? es : en).FAQPage;
    expect(screen.getByRole("link", { name: copy.book })).toHaveAttribute("href", `/${locale}/book`);
    expect(screen.getByRole("link", { name: copy.email })).toHaveAttribute("href", "mailto:hello@unionnationaltax.com");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(`${copy.title} ${copy.titleAccent}`);
    const metadata = await generateMetadata({ params: Promise.resolve({ locale }) });
    expect(metadata.title).toBe(copy.metaTitle);
    expect(metadata.description).toBe(copy.metaDescription);
});
