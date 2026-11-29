import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookingReturnLink } from "./BookingReturnLink";

const state = vi.hoisted(() => ({ locale: "en" }));
vi.mock("next-intl", () => ({ useLocale: () => state.locale }));
vi.mock("@/i18n/navigation", () => ({ getPathname: ({ locale, href }: { locale: string; href: string }) => `/${locale}${href.startsWith("/#") ? href.slice(1) : href}` }));
vi.mock("@/lib/analytics/bookingFunnel", () => ({ trackBookingFunnelEvent: vi.fn() }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("BookingReturnLink", () => {
    it.each(["en", "es"])("keeps the %s fallback a native localized anchor", (locale) => {
        state.locale = locale;
        vi.spyOn(document, "referrer", "get").mockReturnValue("");
        render(<BookingReturnLink href="/#how-it-works" label="Return" />);
        const link = screen.getByRole("link", { name: "Return" });
        expect(link).toHaveAttribute("href", `/${locale}#how-it-works`);
        const click = new MouseEvent("click", { bubbles: true, cancelable: true });
        fireEvent(link, click);
        expect(click.defaultPrevented).toBe(false);
    });

    it("uses available same-site history only for ordinary clicks", () => {
        vi.spyOn(document, "referrer", "get").mockReturnValue(`${window.location.origin}/en`);
        vi.spyOn(window.history, "length", "get").mockReturnValue(2);
        const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
        render(<BookingReturnLink href="/#how-it-works" label="Return" />);
        const link = screen.getByRole("link");
        const modified = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });
        fireEvent(link, modified);
        expect(modified.defaultPrevented).toBe(false);
        expect(back).not.toHaveBeenCalled();
        const ordinary = new MouseEvent("click", { bubbles: true, cancelable: true });
        fireEvent(link, ordinary);
        expect(ordinary.defaultPrevented).toBe(true);
        expect(back).toHaveBeenCalledOnce();
    });
});
