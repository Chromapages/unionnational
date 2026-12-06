import { existsSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ComponentPropsWithoutRef } from "react";
import { NextIntlClientProvider } from "next-intl";
import { IndustryServiceExperience } from "./IndustryServiceExperience";
import { getIndustryServiceContent } from "@/lib/industries/service-content";
import { generateMetadata as restaurantMetadata } from "@/app/[locale]/industries/restaurants/page";
import { generateMetadata as constructionMetadata } from "@/app/[locale]/industries/construction/page";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

vi.mock("@/i18n/navigation", () => ({ Link: (props: ComponentPropsWithoutRef<"a">) => <a {...props} /> }));
vi.mock("@/components/contact/MultiStepContactForm", () => ({ MultiStepContactForm: ({ industry }: { industry: string }) => <div data-testid="industry-form" data-industry={industry} /> }));
vi.mock("@/components/layout/HeaderWrapper", () => ({ HeaderWrapper: () => null }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));

describe("rebuilt industry service experiences", () => {
    it.each(["restaurants", "construction"] as const)("uses truthful localized %s content and the correct embedded inquiry", async industry => {
        for (const locale of ["en", "es"]) {
            const copy = getIndustryServiceContent(industry, locale);
            const messages = locale === "es" ? es : en;
            const view = render(
                <NextIntlClientProvider locale={locale} timeZone="UTC" messages={messages}>
                    <IndustryServiceExperience industry={industry} locale={locale} />
                </NextIntlClientProvider>
            );
            const trail = within(screen.getByRole("navigation", { name: messages.Header.breadcrumbNavigationAria }));
            expect(trail.getByRole("list")).toBeInTheDocument();
            expect(trail.getByRole("link", { name: copy.directory })).toHaveAttribute("href", "/industries");
            expect(trail.getByText(copy.name)).toHaveAttribute("aria-current", "page");
            expect(trail.queryByRole("link", { name: copy.name })).not.toBeInTheDocument();
            expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
            expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(copy.title);
            expect(screen.getByRole("link", { name: copy.cta })).toHaveAttribute("href", "#consultation-form");
            expect(screen.getByTestId("industry-form")).toHaveAttribute("data-industry", industry);
            expect(screen.getByRole("img", { name: copy.imageAlt })).toBeInTheDocument();
            expect(existsSync(join(process.cwd(), "public", copy.image))).toBe(true);
            const questions = within(screen.getByRole("region", { name: copy.faqTitle }));
            const triggers = questions.getAllByRole("button");
            expect(triggers.map(button => button.textContent)).toEqual(copy.faqs.map(faq => faq.question));
            expect(triggers[0]).toHaveAttribute("aria-expanded", "false");
            fireEvent.click(triggers[0]);
            fireEvent.click(triggers[1]);
            expect(triggers[0]).toHaveAttribute("aria-expanded", "true");
            expect(triggers[1]).toHaveAttribute("aria-expanded", "true");
            expect(questions.getByRole("region", { name: copy.faqs[0].question })).toHaveTextContent(copy.faqs[0].answer);
            expect(questions.getByRole("region", { name: copy.faqs[1].question })).toHaveTextContent(copy.faqs[1].answer);
            expect(view.container.textContent).toMatch(/CFO/);
            expect(copy.topics.some(topic => topic.description.endsWith("?"))).toBe(false);
            expect(view.container.textContent).not.toMatch(/\$|\d+%|COO|Section 45B|3-year|free audit|spots limited|guaranteed|IRS resolution/i);
            const inquiry = view.container.querySelector("#consultation-form")! as HTMLElement;
            expect(screen.getByText(copy.privacy)).toBeVisible();
            expect(within(inquiry).getByTestId("industry-form")).toBeVisible();
            if (industry === "construction") expect(inquiry).toHaveAttribute("tabindex", "-1");
            const metadata = await (industry === "restaurants" ? restaurantMetadata : constructionMetadata)({ params: Promise.resolve({ locale }) });
            expect(metadata.title).toBe(copy.metadataTitle);
            expect(metadata.description).toBe(copy.metadataDescription);
            expect(metadata.alternates?.canonical).toBe(`https://unionnationaltax.com/${locale}/industries/${industry}`);
            view.unmount();
        }
    });
    it("keeps restaurant and construction narratives specific to their decisions", () => {
        const restaurant = getIndustryServiceContent("restaurants", "en");
        const construction = getIndustryServiceContent("construction", "en");
        expect(restaurant.topics.map(topic => topic.title)).toContain("Menu economics");
        expect(construction.topics.map(topic => topic.title)).toContain("Work-in-progress reporting");
        expect(restaurant.title).toBe("Restaurant CFO Partnership");
        expect(construction.title).toBe("Construction CFO Partnership");
        expect(restaurant.title).not.toBe(construction.title);
        expect(restaurant.image).not.toBe(construction.image);
    });
});
