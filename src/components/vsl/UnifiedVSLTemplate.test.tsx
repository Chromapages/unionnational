import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NextIntlClientProvider } from "next-intl";
import { UnifiedVSLTemplate } from "./UnifiedVSLTemplate";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

vi.mock("next/link", () => ({ default: (props: React.ComponentPropsWithoutRef<"a">) => <a {...props} /> }));
vi.mock("@/i18n/navigation", () => ({ Link: (props: React.ComponentPropsWithoutRef<"a">) => <a {...props} /> }));
afterEach(cleanup);

it.each(["en", "es"])("renders all VSL fallbacks and disclosure in %s", locale => {
    const messages = locale === "es" ? es : en;
    const copy = messages.VSL;
    render(<NextIntlClientProvider locale={locale} messages={messages}><UnifiedVSLTemplate data={{}} industry="tax-resolution" /></NextIntlClientProvider>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(copy.hero.headline);
    expect(screen.getByRole("link", { name: copy.hero.call })).toHaveAttribute("href", "tel:+13854255410");
    expect(screen.getByRole("link", { name: copy.hero.callLabel })).toHaveAttribute("href", "tel:+13854255410");
    expect(screen.getByText(copy.process.title)).toBeInTheDocument();
    expect(screen.getByText(copy.results.headline)).toBeInTheDocument();
    expect(screen.getByText(copy.testimonial.company, { exact: false })).toBeInTheDocument();
    for (const [index, faq] of copy.faq.items.entries()) {
        const trigger = screen.getByRole("button", { name: faq.question });
        if (index > 0) fireEvent.click(trigger);
        expect(trigger).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByText(faq.answer)).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole("button", { name: copy.incentiveDisclosure }));
    expect(screen.getByText(copy.incentiveTerms)).toBeInTheDocument();
    if (locale === "es") {
        expect(screen.queryByText(en.VSL.problem.badge)).not.toBeInTheDocument();
        expect(screen.queryByText(en.VSL.final.availability)).not.toBeInTheDocument();
    }
});
