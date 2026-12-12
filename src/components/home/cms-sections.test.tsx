import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { DifferentiationSection } from "./DifferentiationSection";
import { ServicesSection } from "./ServicesSection";

vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("@/components/ui/RevealOnScroll", () => ({
    RevealOnScroll: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock("next-intl/server", () => ({
    getTranslations: async () => (key: string) => key === "viewAllCta" ? es.HomePage.ServicesSection.viewAllCta : key,
}));

describe("Homepage comparison content", () => {
    it.each([["en", en], ["es", es]] as const)("keeps %s comparisons paired and in editorial order", (_, messages) => {
        const copy = messages.HomePage.DifferentiationSection;
        const competitorItems = Object.values(copy.competitorItems);
        const ourItems = Object.values(copy.ourItems);
        render(<DifferentiationSection data={{ ...copy, competitorItems, ourItems, ctaUrl: "/booking" }} />);

        const heading = screen.getByRole("heading", { level: 2 });
        expect(heading).toHaveTextContent([copy.title, copy.titleHighlight].join(" ").trim());
        expect(screen.getByText(copy.subtitle)).toBeInTheDocument();
        const lists = screen.getAllByRole("list");
        [competitorItems, ourItems].forEach((items, column) => {
            const rows = within(lists[column]).getAllByRole("listitem");
            expect(rows).toHaveLength(items.length);
            items.forEach(({ title, description }, index) => {
                expect(rows[index]).toHaveTextContent(title);
                expect(rows[index]).toHaveTextContent(description);
            });
        });
        expect(screen.getByRole("link", { name: copy.ctaPrimary })).toHaveAttribute("href", "/booking");
    });

    it("fills missing fields and rows without replacing valid edits or exposing an unsafe link", () => {
        render(<DifferentiationSection data={{
            competitorItems: [{ title: "Seasonal filing", description: "" }],
            ourItems: [{ title: "", description: "Quarterly reviews" }],
            ctaUrl: "javascript:void(0)",
        }} />);
        const rows = screen.getAllByRole("listitem");
        expect(rows).toHaveLength(8);
        expect(rows[0]).toHaveTextContent("Seasonal filing");
        expect(rows[0]).toHaveTextContent("Only hear from them in April");
        expect(rows[3]).toHaveTextContent("Compliance Only");
        expect(rows[4]).toHaveTextContent("Proactive Strategy");
        expect(rows[4]).toHaveTextContent("Quarterly reviews");
        expect(rows[7]).toHaveTextContent("Full Visibility");
        expect(screen.getByRole("link", { name: "Book Strategy Call" })).toHaveAttribute("href", "/contact");
        expect(screen.getByRole("link", { name: "Meet the Team" })).toHaveAttribute("href", "/about");
    });

    it("restores both comparison columns when the CMS omits the arrays", () => {
        render(<DifferentiationSection data={{ competitorItems: undefined, ourItems: undefined }} />);
        const rows = screen.getAllByRole("listitem");
        expect(rows).toHaveLength(8);
        for (const row of rows) {
            expect(row.querySelector("strong")).not.toBeEmptyDOMElement();
            expect(row.querySelector("p")).not.toBeEmptyDOMElement();
        }
    });

    it("falls back to readable service outcomes and the available comparison link when translations are incomplete", async () => {
        render(await ServicesSection());
        for (const title of [
            "Keep more of what you earn.",
            "Make confident decisions.",
            "Make bigger moves with confidence.",
            "Set your business up for what's next.",
            "Compare services and find the right fit.",
        ]) {
            expect(screen.getAllByText(title).length).toBeGreaterThan(0);
        }
        const compare = screen.getByTestId("services-section-compare-all");
        expect(compare).toHaveAccessibleName(es.HomePage.ServicesSection.viewAllCta);
        expect(compare).toHaveAttribute("href", "/services");
        expect(screen.queryByText(/^(blocks|comparisonBanner)\./)).not.toBeInTheDocument();
    });
});
