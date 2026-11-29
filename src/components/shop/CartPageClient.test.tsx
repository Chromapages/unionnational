import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { useCartStore } from "@/store/useCartStore";
import { CartPageClient } from "./CartPageClient";

const checkout = vi.hoisted(() => vi.fn());
vi.mock("next-intl", () => ({ useLocale: () => "en", useTranslations: () => (key: string) => key }));
vi.mock("next/image", () => ({ default: (props: React.ComponentProps<"img">) => { const { fill: _fill, ...image } = props as React.ComponentProps<"img"> & { fill?: boolean }; return <img {...image} />; } }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>, useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/shop/checkout-client", async load => ({ ...await load<object>(), beginCheckout: checkout }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("checkout=cancelled") }));

describe("full cart controls", () => {
    beforeEach(() => {
        checkout.mockReset().mockResolvedValue({ ok: false, code: "CART_TOO_LARGE", message: "Untrusted server prose" });
        useCartStore.getState().clearCart();
        useCartStore.getState().addItem({ id: "book::digital", productId: "book", slug: "book", title: "Book", price: 27, image: "/book.png", format: "digital" });
    });
    afterEach(cleanup);

    it("announces the actionable checkout failure", async () => {
        render(<CartPageClient />);
        fireEvent.click(screen.getByRole("button", { name: "checkout" }));
        await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("checkoutTooLarge"));
        expect(screen.getByRole("alert")).not.toHaveTextContent("Untrusted server prose");
        expect(screen.getByRole("link", { name: "recoveryCta" })).toHaveAttribute("href", "/contact");
    });

    it("uses 44px quantity controls and a fixed thumbnail sizes hint", () => {
        const { container } = render(<CartPageClient />);
        expect(container.querySelector("img")).toHaveAttribute("sizes", "80px");
        expect(screen.getByRole("button", { name: "decreaseQuantity" })).toHaveClass("min-h-11", "min-w-11");
        expect(screen.getByRole("button", { name: "increaseQuantity" })).toHaveClass("min-h-11", "min-w-11");
    });

    it("shows a changed quote without submitting again or altering a cancelled cart until accepted", async () => {
        checkout.mockResolvedValueOnce({ ok: false, code: "CART_REQUOTE", quote: {
            currency: "USD", items: [{ productId: "book", slug: "book", quantity: 1, unitAmount: 2450 }],
        } });
        render(<CartPageClient />);
        expect(screen.getByText("cancelled")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "checkout" }));
        expect(await screen.findByRole("status")).toHaveTextContent("quoteReview");
        expect(checkout).toHaveBeenCalledTimes(1);
        expect(useCartStore.getState().totalPrice).toBe(27);
        fireEvent.click(screen.getByRole("button", { name: "confirmQuote" }));
        expect(checkout.mock.calls[1][0]).toMatchObject([{ price: 24.5, quantity: 1 }]);
        await screen.findByRole("alert");
        expect(useCartStore.getState().totalPrice).toBe(24.5);
    });

    it("invalidates the quote when quantity changes and focuses the heading after removal", async () => {
        checkout.mockResolvedValueOnce({ ok: false, code: "CART_REQUOTE", quote: {
            currency: "USD", items: [{ productId: "book", slug: "book", quantity: 1, unitAmount: 3600 }],
        } });
        render(<CartPageClient />);
        fireEvent.click(screen.getByRole("button", { name: "checkout" }));
        await screen.findByRole("button", { name: "confirmQuote" });
        fireEvent.click(screen.getByRole("button", { name: "increaseQuantity" }));
        expect(screen.queryByRole("button", { name: "confirmQuote" })).toBeNull();
        expect(useCartStore.getState().totalPrice).toBe(54);
        fireEvent.click(screen.getByRole("button", { name: "removeItem" }));
        expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    });

    it("shows the missing-cover placeholder when the configured source cannot load", () => {
        const { container } = render(<CartPageClient />);
        fireEvent.error(container.querySelector("img")!);
        expect(container.querySelector("[data-cart-cover-fallback]")).toBeInTheDocument();
    });
});
