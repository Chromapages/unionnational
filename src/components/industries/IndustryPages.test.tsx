import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import Ecommerce from "@/app/[locale]/industries/e-commerce/EcommerceIndustryClient";
import RealEstate from "@/app/[locale]/industries/real-estate/RealEstateIndustryClient";

vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("next-intl", () => ({ useTranslations: () => () => "Home" }));
vi.mock("@/components/industries/IndustriesDesktopExperience", () => ({ IndustryExpertise: () => null }));
vi.mock("@/components/home/FinalBookingCTA", () => ({ FinalBookingCTA: () => null }));

for (const locale of ["en", "es"] as const) {
    it.each([
        { slug: "e-commerce", Page: Ecommerce, en: "online stores", es: "tiendas en línea", service: "/strategic-bookkeeping" },
        { slug: "real-estate", Page: RealEstate, en: "real estate investors", es: "inversiones inmobiliarias", service: "/tax-planning" },
    ])(locale + " $slug identifies the industry and provides accessible consultation guidance", (item) => {
        const { Page, slug, service } = item;
        const es = locale === "es";
        const { container } = render(<Page locale={locale} />);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(item[locale]);
        const trail = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
        expect(trail.itemListElement[2].item).toBe("https://unionnationaltax.com/" + locale + "/industries/" + slug);
        expect(screen.getByRole("link", { name: es ? "Solicitar una consulta" : "Request a consultation" }))
            .toHaveAttribute("href", "/intake");
        expect(container.querySelector('a[href="' + service + '"]')).toHaveAccessibleName();
        const name = es ? "Cómo preparar su consulta" : "Preparing for your consultation";
        const region = screen.getByRole("region", { name });
        expect(region).toHaveAttribute("tabindex", "0");
        const table = within(region).getByRole("table", { name });
        expect(within(table).getAllByRole("columnheader")).toHaveLength(3);
        expect(within(table).getAllByRole("rowheader").length).toBeGreaterThan(0);
        expect(screen.getByText(es ? /No envíe documentos fiscales/ : /Keep tax documents out/)).toBeInTheDocument();
    });
}
