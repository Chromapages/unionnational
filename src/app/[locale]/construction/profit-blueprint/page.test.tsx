import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { beforeEach, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import ProfitBlueprintPage from "./page";

const { fetch } = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("@/sanity/lib/live", () => ({ sanityFetch: fetch }));
vi.mock("@/sanity/lib/queries", () => ({ PRODUCT_DETAIL_QUERY: "localized-detail" }));
vi.mock("next-intl/server", () => ({
    getTranslations: async ({ locale, namespace }: { locale: "en" | "es"; namespace: "ConstructionBlueprint" }) =>
        createTranslator({ locale, namespace, messages: locale === "es" ? es : en }),
}));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));
vi.mock("@/components/layout/LocaleSwitcher", () => ({ LocaleSwitcher: () => null }));
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/shop/CartSidebar", () => ({ CartSidebar: () => null }));
vi.mock("@/components/construction/profit-blueprint/BlueprintFAQ", () => ({ BlueprintFAQ: () => null }));
vi.mock("@/components/construction/profit-blueprint/ExitIntentChecklist", () => ({ ExitIntentChecklist: () => null }));
vi.mock("@/components/construction/profit-blueprint/BlueprintMoreInfoForm", () => ({ BlueprintMoreInfoForm: () => null }));
vi.mock("@/components/construction/profit-blueprint/MathSection", () => ({ MathSection: () => null }));
vi.mock("@/components/construction/profit-blueprint/BlueprintServicesAlternative", () => ({ BlueprintServicesAlternative: () => null }));
vi.mock("@/components/construction/profit-blueprint/HeroVideoEmbed", () => ({ default: () => null }));
vi.mock("@/components/construction/profit-blueprint/BlueprintAuthorBio", () => ({ BlueprintAuthorBio: () => null }));

beforeEach(() => fetch.mockReset());

it.each([
    ["en", en, "The Blueprint · $29 — Full Bundle: Physical, Digital &amp; Audio"],
    ["es", es, "El Plan · $29 — Paquete completo: edición impresa, digital y audio"],
] as const)("renders the inquiry-only bundle in %s even with stale priced CMS editions", async (locale, messages, offerLine) => {
    fetch.mockResolvedValueOnce({ data: { price: 39, editions: [{ price: 27, format: "digital", stripePriceId: "price_fixture" }] } });
    const html = renderToStaticMarkup(<NextIntlClientProvider locale={locale} messages={messages}>
        {await ProfitBlueprintPage({ params: Promise.resolve({ locale }) })}
    </NextIntlClientProvider>);
    expect(html).toContain(offerLine);
    expect(html).toContain(messages.ConstructionBlueprint.offerUnavailable);
    expect(html).toContain(`href="/contact">${messages.ConstructionBlueprint.offerInquiry}</a>`);
    expect(html).not.toMatch(/\$27|\$39|price_fixture/);
});
