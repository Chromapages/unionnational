import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ServiceDetailClient from "@/app/[locale]/services/[slug]/ServiceDetailClient";
import { ServicesClient, type Service as CatalogService } from "./ServicesClient";
import { ServiceSidebar } from "./ServiceSidebar";
import { RelatedServices } from "./RelatedServices";
import { PartnerProgramsSection } from "./PartnerProgramsSection";
import { PartnerProgramCard } from "./PartnerProgramCard";
import type { Service, SanityBlock, PricingTier } from "@/types/sanity";
vi.mock("next-intl", () => ({ useLocale: () => "en", useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({ Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/ui/SwipeableCarousel", () => ({ SwipeableCarousel: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/sanity/lib/image", () => ({ urlFor: () => ({ width: () => ({ height: () => ({ url: () => "https://example.test/poster.jpg" }) }) }) }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function block(text: string, style = "normal", extra = {}): SanityBlock {
    return { _type: "block", _key: text, style, children: [{ _type: "span", _key: "text", text, marks: [] }], markDefs: [], ...extra };
}
const offer: PricingTier = { _id: "offer", name: "Return review", slug: { current: "return-review" }, category: "individual", price: "$300", features: ["Reviewed return"] };
const service: Service = {
    _id: "service", _type: "service", _createdAt: "", _updatedAt: "", _rev: "fixture",
    title: "Tax review", slug: { current: "tax-filing" }, shortDescription: "Review before filing", description: [],
    features: ["Accurate returns", "Review deductions"], keyBenefit: { en: "Clarity" }, impactGoal: { en: "Plan ahead" },
    eligibilityPros: ["Business owner"], targetAudience: "Owners", pricingOffers: [offer],
    faq: [{ q: "When to start?", a: "Before the filing deadline." }],
};
describe("service detail and catalog navigation", () => {
    it("shows fallback content, shared prices and only valid related routes", () => {
        render(<ServiceDetailClient service={service} tiers={[offer, { ...offer, _id: "advisory", name: "Advisory hidden", category: "advisory" }]}
            relatedServices={[{ _id: "related", title: "Payroll", slug: { current: "payroll-services" }, shortDescription: "Run payroll" }]}
            breadcrumbItems={[{ label: "Services", href: "/services" }, { label: "Tax review", href: "/tax-filing" }]} />);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Tax review");
        expect(screen.getByRole("heading", { name: "Overview" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Tax Preparation Pricing" })).toBeInTheDocument();
        expect(screen.queryByText("Advisory hidden")).not.toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Plan ahead" })).toBeInTheDocument();
        expect(screen.getByText("Business owner")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Get Started" })).toHaveAttribute("href", "/contact");
        for (const link of screen.getAllByRole("link", { name: /Payroll/ })) expect(link).toHaveAttribute("href", "/payroll-services");
        expect(screen.getByText("Before the filing deadline.")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "When to start?" }));
        expect(screen.getByRole("button", { name: "When to start?" })).toHaveAttribute("aria-expanded", "false");
    });
    it("renders semantic article blocks and rejects executable links", () => {
        const link = (href: string, text: string) => block(text, "normal", {
            children: [{ _type: "span", _key: "text", text, marks: ["link"] }], markDefs: [{ _type: "link", _key: "link", href }],
        });
        render(<ServiceDetailClient service={{ ...service, slug: { current: "custom" }, keyBenefit: "Savings", impactGoal: "Forward view", faq: [],
            fullDescription: [block("Deep overview", "h2"), block("Details", "h3"), block("Quotation", "blockquote"),
                block("Bullet", "normal", { listItem: "bullet", level: 1 }), block("Numbered", "normal", { listItem: "number", level: 1 }),
                link("https://example.test/reference", "Safe reference"), link("javascript:alert(1)", "Unsafe reference")],
        }} relatedServices={[]} breadcrumbItems={[]} />);
        expect(screen.getByRole("heading", { name: "Deep overview" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Details" })).toBeInTheDocument();
        expect(screen.getByText("Quotation").tagName).toBe("BLOCKQUOTE");
        expect(screen.getByText("Bullet").closest("ul")).toBeTruthy();
        expect(screen.getByText("Numbered").closest("ol")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Safe reference" })).toHaveAttribute("rel", "noopener noreferrer");
        expect(screen.queryByRole("link", { name: "Unsafe reference" })).not.toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Tax Preparation Pricing" })).not.toBeInTheDocument();
    });
    it("filters malformed related slugs and handles sparse cards", () => {
        const view = render(<RelatedServices services={["", "undefined", "null", "../unsafe", "javascript:alert(1)"].map((slug, index) => ({ _id: String(index), title: "Invalid", slug }))} />);
        expect(view.container).toBeEmptyDOMElement();
        view.rerender(<RelatedServices services={[{ _id: "ok", title: "Custom service", slug: "custom-service", icon: "UnknownIcon" }]} />);
        expect(screen.getAllByRole("link")).toHaveLength(2);
        for (const link of screen.getAllByRole("link")) expect(link).toHaveAttribute("href", "/services/custom-service");
    });
    it("tracks visible sections and applies the header scroll offset", () => {
        const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
        const view = render(<><section id="overview" /><section id="comparison" /><section id="faq" />
            <ServiceSidebar title="Review" icon="UnknownIcon" features={["A", "B", "C", "D", "E"]} hasComparison hasFaq /></>);
        const overview = document.getElementById("overview")!;
        const comparison = document.getElementById("comparison")!;
        vi.spyOn(overview, "getBoundingClientRect").mockReturnValue({ top: -200 } as DOMRect);
        vi.spyOn(comparison, "getBoundingClientRect").mockReturnValue({ top: 150 } as DOMRect);
        fireEvent.scroll(window);
        expect(screen.getByRole("button", { name: "Why Choose Us" })).toHaveClass("font-medium");
        fireEvent.click(screen.getByRole("button", { name: "Why Choose Us" }));
        expect(scroll).toHaveBeenLastCalledWith({ top: 50, behavior: "smooth" });
        expect(screen.queryByText("E")).not.toBeInTheDocument();
        view.rerender(<ServiceSidebar title="Minimal" icon="Briefcase" features={[]} hasOverview={false} />);
        expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    });
    it("groups custom catalog services and presents multiple shared offers", () => {
        const catalog: CatalogService = { _id: "custom", title: "Custom support", slug: { current: "custom-support" }, shortDescription: "Support description",
            category: "Compliance Support", icon: "UnknownIcon", impactGoal: "", features: ["One", "Two", "Three", "Fourth omitted"],
            pricingOffers: [offer, { ...offer, _id: "second", name: "Business review", price: "$500", priceNote: "Per return" }] };
        render(<ServicesClient services={[catalog, { ...catalog, _id: "plain", title: "Other support", pricingOffers: [] }]} />);
        expect(screen.getByRole("heading", { name: "servicesDropdownComplianceSupportLabel" })).toBeInTheDocument();
        expect(screen.getByText("Return review")).toBeInTheDocument();
        expect(screen.getByText("Business review")).toBeInTheDocument();
        expect(screen.getByText("Per return")).toBeInTheDocument();
        expect(screen.getByText("Contact us for pricing")).toBeInTheDocument();
        expect(screen.queryByText("Fourth omitted")).not.toBeInTheDocument();
        expect(screen.getAllByRole("link", { name: "View Details" })[0]).toHaveAttribute("href", "/services/custom-support");
    });
});
describe("partner program selection", () => {
    it("updates the selected slide through clicks, keyboard and scrolling", () => {
        render(<PartnerProgramsSection />);
        const carousel = screen.getByRole("region", { name: "Specialized partner programs" });
        const scrollTo = vi.fn();
        carousel.scrollTo = scrollTo;
        Object.defineProperty(carousel, "clientWidth", { value: 300 });
        Array.from(carousel.children).forEach((child, index) => {
            Object.defineProperty(child, "offsetLeft", { value: index * 300 });
            Object.defineProperty(child, "offsetWidth", { value: 300 });
        });
        const second = screen.getByRole("button", { name: "Go to program 2: Restaurant CFO Program" });
        fireEvent.click(second);
        expect(scrollTo).toHaveBeenLastCalledWith({ left: 300, behavior: "auto" });
        expect(second).toHaveAttribute("aria-current", "true");
        const first = screen.getByRole("button", { name: "Go to program 1: Construction CFO Program" });
        fireEvent.keyDown(first, { key: " " });
        expect(first).toHaveAttribute("aria-current", "true");
        fireEvent.keyDown(second, { key: "Enter" });
        expect(second).toHaveAttribute("aria-current", "true");
        fireEvent.keyDown(first, { key: "Tab" });
        expect(second).toHaveAttribute("aria-current", "true");
        carousel.scrollLeft = 0;
        fireEvent.scroll(carousel);
        expect(first).toHaveAttribute("aria-current", "true");
        carousel.scrollLeft = 300;
        fireEvent.scroll(carousel);
        expect(second).toHaveAttribute("aria-current", "true");
        expect(within(carousel).getAllByRole("link").map(link => link.getAttribute("href"))).toEqual(["/vsl/construction", "/vsl/restaurants"]);
    });
    it("falls back to Contact for an unsafe program destination", () => {
        render(<PartnerProgramCard title="Fixture" description="Program" icon="MissingIcon" colorTheme="orange" stats={[]} features={[]} ctaUrl="javascript:alert(1)" />);
        expect(screen.getByRole("link", { name: "Fixture" })).toHaveAttribute("href", "/contact");
        expect(screen.getByRole("link", { name: "Apply now" })).toHaveAttribute("href", "https://unionnationaltaxsolution.com/application-page");
    });
});
