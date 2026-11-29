import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import BookPage from "./page";

vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/components/layout/HeaderWrapper", () => ({ HeaderWrapper: () => null }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));
vi.mock("@/components/layout/InnerPageHeader", () => ({ InnerPageHeader: ({ navigation }: { navigation: ReactNode }) => <>{navigation}</> }));
vi.mock("@/components/booking/BookingCalendar", () => ({ BookingCalendar: () => null }));
vi.mock("@/components/booking/BookingReturnLink", () => ({ BookingReturnLink: ({ href, label }: { href: string; label: string }) => <a href={href}>{label}</a> }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));

afterEach(cleanup);

describe("booking return context", () => {
    it.each(["en", "es"])("supports current and legacy strategy links in %s", async (locale) => {
        for (const returnTo of ["/#contact", "/#how-it-works"]) {
            render(await BookPage({ params: Promise.resolve({ locale }), searchParams: Promise.resolve({ returnTo }) }));
            expect(screen.getByRole("link", { name: "backStrategy" })).toHaveAttribute("href", "/#how-it-works");
            cleanup();
        }
    });
});
