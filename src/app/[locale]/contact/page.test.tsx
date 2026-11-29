import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ContactPage, { generateMetadata } from "./page";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const fetchMock = vi.hoisted(() => vi.fn());
vi.mock("@/sanity/lib/live", () => ({ sanityFetch: fetchMock }));
vi.mock("@/sanity/lib/queries", () => ({ CONTACT_SETTINGS_QUERY: "contact", FAQ_QUERY: "faq", SITE_SETTINGS_QUERY: "settings", TESTIMONIALS_QUERY: "testimonials" }));
vi.mock("@/sanity/lib/image", () => ({ urlFor: () => ({ width: () => ({ height: () => ({ url: () => "https://example.com/contact.jpg" }) }) }) }));
vi.mock("next-intl/server", () => ({ getTranslations: () => Promise.resolve((key: string) => key) }));
vi.mock("@/components/layout/HeaderWrapper", () => ({ HeaderWrapper: () => null }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));
vi.mock("@/components/contact/MultiStepContactForm", () => ({ MultiStepContactForm: () => null }));
vi.mock("@/components/privacy/CookieConsentBanner", () => ({ CookieConsentBanner: () => null }));
vi.mock("@/components/home/FAQSection", () => ({ FAQSection: () => null }));

describe("contact metadata indexing", () => {
    beforeEach(() => fetchMock.mockReset());

    it("honors CMS noindex while keeping the localized canonical and title", async () => {
        fetchMock.mockResolvedValue({ data: { seo: { metaTitle: "Contact the team", metaDescription: "Replies in 2 hours", noIndex: true } } });

        const metadata = await generateMetadata({ params: Promise.resolve({ locale: "es" }) });
        expect(metadata.robots).toEqual({ index: false, follow: false });
        expect(metadata.title).toBe("Contact the team");
        expect(metadata.description).toBe("description");
        expect(metadata.openGraph?.description).toBe("description");
        expect(metadata.alternates?.canonical).toBe("https://unionnationaltax.com/es/contact");
    });

    it.each([false, undefined])("preserves inherited indexing when noindex is %s", async (noIndex) => {
        fetchMock.mockResolvedValue({ data: { seo: { noIndex } } });

        const metadata = await generateMetadata({ params: Promise.resolve({ locale: "en" }) });
        expect(metadata.robots).toBeUndefined();
    });
});

it.each(["en", "es"])("uses owner-approved contact details and matching JSON-LD in %s, even with conflicting CMS data", async locale => {
    fetchMock.mockImplementation(({ query }) => Promise.resolve({ data: query === "faq" ? [] : {
        contactPhone: "(555) 123-4567", phone: "(555) 555-5555", contactEmail: "wrong@example.test",
        officeAddress: { city: "New York" }, address: { city: "New York" }, heroStats: { responseTime: "2 hours" },
    } }));
    const page = await ContactPage({ params: Promise.resolve({ locale }) });
    const { container } = render(<NextIntlClientProvider locale={locale} messages={locale === "es" ? es : en}>{page}</NextIntlClientProvider>);
    expect(screen.getAllByRole("link", { name: /385/ })).toHaveLength(2);
    for (const link of screen.getAllByRole("link", { name: /385/ })) expect(link).toHaveAttribute("href", "tel:+13854255410");
    expect(screen.getAllByRole("link", { name: /hello@unionnationaltax.com/ })).toHaveLength(2);
    for (const link of screen.getAllByRole("link", { name: /hello@unionnationaltax.com/ })) expect(link).toHaveAttribute("href", "mailto:hello@unionnationaltax.com");
    expect(screen.getByText("287 E 950 S, Orem, UT 84058")).toBeInTheDocument();
    expect(JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!)).toMatchObject({
        "@type": "AccountingService", telephone: "+13854255410", email: "hello@unionnationaltax.com",
        address: { streetAddress: "287 E 950 S", addressLocality: "Orem", addressRegion: "UT", postalCode: "84058" },
    });
    expect(container.innerHTML).not.toMatch(/555-5555|123-4567|New York|wrong@example.test|2 hours/);
});
