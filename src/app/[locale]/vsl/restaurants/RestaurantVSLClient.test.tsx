import { cleanup, render as renderWithRTL, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UnifiedVSLTemplate } from "@/components/vsl/UnifiedVSLTemplate";
import { campaignMetadata } from "@/components/vsl/campaigns";
import RestaurantVSLClient from "./RestaurantVSLClient";

vi.mock("next/link", () => ({ default: (props: React.ComponentPropsWithoutRef<"a">) => <a {...props} /> }));
vi.mock("@/i18n/navigation", () => ({ Link: (props: React.ComponentPropsWithoutRef<"a">) => <a {...props} /> }));
vi.mock("@/components/ui/LuxuryTravelIncentive", () => ({ LuxuryTravelIncentive: () => null }));
vi.mock("@/components/ui/VideoEmbed", () => ({ default: () => null }));
vi.mock("@/components/vsl/VSLMetricsBar", () => ({ VSLMetricsBar: () => null }));
vi.mock("@/components/vsl/VSLProblemStatement", () => ({ VSLProblemStatement: () => null }));
vi.mock("@/components/vsl/VSLHowItWorks", () => ({ VSLHowItWorks: () => null }));
vi.mock("@/components/vsl/VSLClientResults", () => ({ VSLClientResults: () => null }));
vi.mock("@/components/vsl/VSLTestimonial", () => ({ VSLTestimonial: () => null }));
vi.mock("@/components/vsl/VSLFaq", () => ({ VSLFaq: () => null }));

afterEach(cleanup);

function render(view: React.ReactElement, locale = "en") {
  return renderWithRTL(view, { wrapper: ({ children }) => <NextIntlClientProvider locale={locale} messages={locale === "es" ? es : en} timeZone="UTC">{children}</NextIntlClientProvider> });
}

describe("legacy restaurant primary action", () => {
  it.each(["/en/vsl/construction", "/vsl", "/apply"])("ignores CMS destination %s in both languages", (heroCtaUrl) => {
    for (const locale of ["en", "es", undefined]) {
      render(<RestaurantVSLClient locale={locale} data={{
        heroCtaUrl,
        heroCtaText: "Apply now",
        heroHeadline: "Legacy restaurant headline",
        ctaHeadline: "Legacy final headline",
        urgencyText: "Legacy final subtext",
      }} />);

      const label = locale === "es" ? "Hablemos de su restaurante" : "Discuss restaurant support";
      const links = screen.getAllByRole("link", { name: label });
      expect(links).toHaveLength(3);
      for (const link of links) {
        expect(link).toHaveAttribute("href", `/${locale === "es" ? "es" : "en"}/industries/restaurants#consultation-form`);
      }
      expect(screen.queryByRole("link", { name: "Apply now" })).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Legacy restaurant headline" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Legacy final headline" })).toBeInTheDocument();
      expect(screen.getByText("Legacy final subtext")).toBeInTheDocument();
      cleanup();
    }
  });

  it("uses the restaurant action without CMS data", () => {
    render(<RestaurantVSLClient locale="es" />);
    const links = screen.getAllByRole("link", { name: "Hablemos de su restaurante" });
    expect(links).toHaveLength(3);
    for (const link of links) {
      expect(link).toHaveAttribute("href", "/es/industries/restaurants#consultation-form");
    }
  });
});

describe("shared VSL compatibility", () => {
  it.each([
    ["construction", "obra"],
    ["restaurants", "restaurante"],
    ["real-estate", "alquiler"],
    ["tax-resolution", "aviso del IRS"],
  ] as const)("localizes %s and keeps the mobile phone consistent", (industry, topic) => {
    const { container } = render(<UnifiedVSLTemplate industry={industry} data={{}} />, "es");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(topic);
    expect(screen.getByRole("link", { name: "Llame ahora" })).toHaveAttribute("href", "tel:+13854255410");
    expect(container.querySelector("#cta")).toBeInTheDocument();
    const metadata = campaignMetadata(industry, "es");
    expect(metadata.title).not.toBe(campaignMetadata(industry, "en").title);
    expect(metadata.alternates?.canonical).toBe(`https://unionnationaltax.com/es/vsl/${industry}`);
  });

  const applicationUrl = "https://unionnationaltaxsolution.com/application-page";

  it.each(["en", "es"])("uses only the fixed application URL for %s generic actions", (locale) => {
    render(<UnifiedVSLTemplate industry="construction" data={{ heroCtaUrl: `/${locale}/apply?source=fixture#unused` }} />, locale);
    const links = screen.getAllByRole("link", { name: locale === "es" ? "Solicitar ahora" : "Apply now" });
    expect(links).toHaveLength(3);
    for (const link of links) {
      expect(link).toHaveAttribute("href", locale === "es" ? "https://unionnationaltaxsolution.com/application-es" : applicationUrl);
      expect(link).toHaveAttribute("referrerpolicy", "no-referrer");
    }
  });

  it("localizes an English application supplied in Spanish campaign content", () => {
    render(<UnifiedVSLTemplate industry="construction" data={{ heroCtaUrl: applicationUrl }} />, "es");
    expect(screen.queryByText(/en ingl\u00e9s/i)).toBeNull();
    for (const link of screen.getAllByRole("link", { name: "Solicitar ahora" })) {
      expect(link).toHaveAttribute("href", "https://unionnationaltaxsolution.com/application-es");
    }
  });

  it.each(["/en/construction/apply", "/es/restaurants/apply", "/en/book", "/es/contact"])("keeps %s intact", (href) => {
    render(<UnifiedVSLTemplate industry="construction" data={{ heroCtaUrl: href, heroCtaText: "Existing action" }} />);
    const links = screen.getAllByRole("link", { name: "Existing action" });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", href);
  });
  it.each(["construction", "real-estate", "tax-resolution"] as const)("preserves %s CMS actions and defaults without an override", (industry) => {
    const { rerender } = render(<UnifiedVSLTemplate industry={industry} data={{ heroCtaUrl: "/existing-campaign", heroCtaText: "Existing action" }} />);
    expect(screen.getAllByRole("link", { name: "Existing action" })).toHaveLength(2);
    for (const link of screen.getAllByRole("link", { name: "Existing action" })) {
      expect(link).toHaveAttribute("href", "/existing-campaign");
    }
    expect(screen.getByRole("link", { name: "Apply now" })).toHaveAttribute("href", applicationUrl);

    rerender(<UnifiedVSLTemplate industry={industry} data={{}} />);
    expect(screen.getByRole("link", { name: "Book Strategy Call" })).toHaveAttribute("href", "#cta");
    const links = screen.getAllByRole("link", { name: "Apply now" });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", applicationUrl);
  });
});
