import type { AnchorHTMLAttributes, ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConstructionBookSalesSection } from "./ConstructionBookSalesSection";
import { BlueprintFAQ } from "./BlueprintFAQ";
const mocks = vi.hoisted(() => ({ checkout: vi.fn() }));
vi.mock("@/lib/shop/checkout-client", () => ({ submitCheckout: mocks.checkout }));
vi.mock("next-intl", () => ({ useLocale: () => "en", useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({ Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => children }));
beforeEach(() => { mocks.checkout.mockReset(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const checkout = { productId: "blueprint", editionId: "print-en", editionLanguage: "en" as const };
describe("construction blueprint offer", () => {
    it("offers an inquiry instead of checkout when the product is unavailable", () => {
        render(<ConstructionBookSalesSection />);
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(screen.getByText("offerUnavailable")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "offerInquiry" })).toHaveAttribute("href", "/contact");
        expect(mocks.checkout).not.toHaveBeenCalled();
    });
    it("sends the selected edition once and redirects only on a valid checkout response", async () => {
        let resolve!: (value: unknown) => void;
        mocks.checkout.mockImplementation(() => new Promise(done => { resolve = done; }));
        const assign = vi.fn();
        vi.stubGlobal("location", { assign });
        render(<ConstructionBookSalesSection checkout={checkout} />);
        expect(screen.getByText("English")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "offerBuy" }));
        fireEvent.click(screen.getByRole("button", { name: "offerCheckoutStarting" }));
        expect(mocks.checkout).toHaveBeenCalledTimes(1);
        expect(mocks.checkout).toHaveBeenCalledWith([expect.objectContaining({ productId: "blueprint", editionId: "print-en", quantity: 1, expectedUnitAmount: 2900 })], "en");
        await act(async () => resolve({ ok: true, code: "STRIPE_CHECKOUT_SESSION_CREATED", redirectUrl: "https://checkout.stripe.com/fixture" }));
        expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/fixture");
    });
    it.each(["rejected", "missing-redirect", "wrong-code", "network"])("retains inquiry and allows retry after %s", async scenario => {
        if (scenario === "network") mocks.checkout.mockRejectedValue(new Error("Offline"));
        else mocks.checkout.mockResolvedValue({ ok: scenario !== "rejected", code: scenario === "wrong-code" ? "OTHER" : "STRIPE_CHECKOUT_SESSION_CREATED" });
        render(<ConstructionBookSalesSection checkout={checkout} />);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "offerBuy" })));
        expect(screen.getByRole("alert")).toHaveTextContent("offerCheckoutError");
        expect(screen.getByRole("button", { name: "offerBuy" })).toBeEnabled();
        expect(screen.getByRole("link", { name: "offerInquiry" })).toHaveAttribute("href", "/contact");
    });
    it.each([true, false])("shows shipping terms matching checkout availability: %s", enabled => {
        render(<BlueprintFAQ checkoutEnabled={enabled} />);
        const shipping = screen.getByRole("button", { name: "offerShippingQuestion" });
        fireEvent.click(shipping);
        expect(shipping).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByText(enabled ? "offerFulfillment" : "offerShippingAnswer")).toBeInTheDocument();
        const question = screen.getByRole("button", { name: "What if I don't have time to read it?" });
        fireEvent.click(question);
        expect(shipping).toHaveAttribute("aria-expanded", "false");
        expect(screen.getByText(/one Saturday morning/)).toBeInTheDocument();
    });
});
