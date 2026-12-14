import { fireEvent, render, screen, within } from "@testing-library/react";
import { createTranslator, NextIntlClientProvider, useLocale } from "next-intl";
import { getLocale } from "next-intl/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { areaDrafts } from "@/data/areaDrafts";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { fetchWithLocale } from "@/sanity/lib/client";
import { getAreas } from "@/sanity/lib/serviceAreas";
import { Footer } from "./Footer";

vi.mock("@/i18n/navigation", () => ({
    Link: function Link({ href, ...props }: React.ComponentProps<"a">) {
        return <a href={`/${useLocale()}${href}`} {...props} />;
    },
}));
vi.mock("next/cache", () => ({ unstable_cache: (callback: () => unknown) => callback }));
vi.mock("next-intl/server", () => ({
    getLocale: vi.fn(),
    getTranslations: async ({ locale, namespace }: { locale: "en" | "es"; namespace: "Footer" | "Header" }) =>
        createTranslator({ locale, namespace, messages: locale === "es" ? es : en }),
}));
vi.mock("@/sanity/lib/client", () => ({ fetchWithLocale: vi.fn() }));
vi.mock("@/sanity/lib/serviceAreas", () => ({ getAreas: vi.fn() }));
vi.mock("@/lib/analytics/footerInteractions", () => ({ trackFooterInteraction: vi.fn() }));
import { trackFooterInteraction } from "@/lib/analytics/footerInteractions";

async function showFooter(locale: "en" | "es", options = {}) {
    vi.mocked(getLocale).mockResolvedValue(locale);
    return render(<NextIntlClientProvider locale={locale} messages={{}} timeZone="UTC">
        {await Footer(options)}
    </NextIntlClientProvider>);
}

describe("Service area footer", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(fetchWithLocale).mockResolvedValue(null);
        vi.mocked(getAreas).mockResolvedValue(areaDrafts.filter(area => area.key === "salt-lake-county"));
    });

    it.each([false, true])("shows the Utah year when UTC has rolled over (compact=%s)", async compact => {
        vi.useFakeTimers({ toFake: ["Date"] });
        try {
            vi.setSystemTime(new Date("2027-01-01T04:00:00Z"));
            await showFooter(compact ? "es" : "en", { compact });
            expect(screen.getByText(/^© 2026 Union National Tax/)).toBeVisible();
        } finally {
            vi.useRealTimers();
        }
    });

    it.each([
        ["en", "Areas we serve", "/en/areas-we-serve", "/en/tax-services-salt-lake-county"],
        ["es", "Áreas de servicio", "/es/areas-de-servicio", "/es/servicios-de-impuestos-salt-lake-county"],
    ] as const)("links only to the %s directory and its local pages", async (locale, title, directory, destination) => {
        await showFooter(locale);
        const group = within(screen.getByRole("navigation", { name: title }));
        expect(group.getByRole("link", { name: title })).toHaveAttribute("href", directory);
        const links = group.getAllByRole("link");
        expect(links.map(link => link.getAttribute("href"))).toEqual([directory, destination]);
        expect(links[1]).toHaveAccessibleName(/Salt Lake/i);
    });

    it("omits the directory when only another language is available", async () => {
        vi.mocked(getAreas).mockResolvedValue(areaDrafts.filter(area => area.locale === "en"));
        await showFooter("es");
        expect(screen.queryByRole("navigation", { name: /Áreas de servicio|Areas we serve/ })).toBeNull();
        expect(screen.getByRole("link", { name: "Contáctenos" })).toHaveAttribute("href", "/es/contact");
    });

    it("preserves the booking action and privacy link during a CMS outage", async () => {
        vi.mocked(getAreas).mockRejectedValue(new Error("Unavailable"));
        vi.mocked(fetchWithLocale).mockRejectedValue(new Error("Unavailable"));
        await showFooter("en", { bookingCta: true });
        expect(screen.queryByRole("navigation", { name: "Areas we serve" })).toBeNull();
        expect(screen.getByRole("link", { name: en.Header.bookCall })).toHaveAttribute("href", "/en/book");
        expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/en/legal/privacy-policy");
    });

    it("skips the area request in compact mode and retains localized legal navigation", async () => {
        vi.mocked(fetchWithLocale).mockImplementation(async query => query.includes("legalPage")
            ? [{ pageType: "terms", slug: "terminos" }] : { footerDisclaimerSummary: "Resumen publicado." });
        await showFooter("es", { compact: true });
        expect(getAreas).not.toHaveBeenCalled();
        expect(screen.queryByRole("navigation", { name: "Áreas de servicio" })).toBeNull();
        expect(screen.getByRole("link", { name: es.Footer.terms })).toHaveAttribute("href", "/es/legal/terminos");
        fireEvent.click(screen.getByRole("button", { name: es.Footer.readDisclaimer }));
        expect(screen.getByRole("dialog")).toHaveAccessibleDescription("Resumen publicado.");
    });

    it("handles nested booking clicks once and ignores untagged area links", async () => {
        const { unmount } = await showFooter("es", { bookingCta: true, bookingLabel: "Reservar" });
        const footer = screen.getByRole("contentinfo");
        footer.addEventListener("click", event => event.preventDefault());
        fireEvent.click(screen.getByRole("link", { name: "Áreas de servicio" }));
        expect(trackFooterInteraction).not.toHaveBeenCalled();
        const label = screen.getByText("Reservar");
        fireEvent.click(label);
        expect(trackFooterInteraction).toHaveBeenCalledWith("footer_contact_activate", "booking_page", undefined);
        unmount();
        fireEvent.click(label);
        expect(trackFooterInteraction).toHaveBeenCalledTimes(1);
    });
});
