import type { AnchorHTMLAttributes } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeaturedProduct } from "./FeaturedProduct";
import { TransactionCard } from "./TransactionCard";
import { ProductOfferSelector } from "./ProductOfferSelector";
import { ProductPreview } from "./ProductPreview";
import { StickyBuyBar } from "@/components/ui/StickyBuyBar";
const mocks = vi.hoisted(() => ({ add: vi.fn(), toggle: vi.fn() }));
vi.mock("@/store/useCartStore", () => ({ useCartStore: () => ({ addItem: mocks.add, toggleCart: mocks.toggle }) }));
vi.mock("next-intl", () => ({ useLocale: () => "en", useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({ Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
beforeEach(() => { mocks.add.mockReset(); mocks.toggle.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const product = { _id: "fixture", title: "Guide", slug: "guide", imageUrl: "/guide.jpg", format: "Digital", price: 30, shortDescription: "Practical guidance" };
describe("purchase selection", () => {
    it("adds a base featured product and opens the cart", () => {
        render(<FeaturedProduct product={{ ...product, compareAtPrice: 50, features: [{ en: "Action plans" }, "", "Worksheets"] }} />);
        expect(screen.getAllByRole("listitem")).toHaveLength(2);
        expect(screen.getByText("featured.save")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "library.addToCart" }));
        expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({ productId: "fixture", price: 30, format: "Digital", title: "Guide" }));
        expect(mocks.toggle).toHaveBeenCalledOnce();
    });
    it("uses the sole edition's price and provider mapping", () => {
        render(<FeaturedProduct product={{ ...product, editions: [{ id: "print", name: "Printed", format: "print", price: 45, stripePriceId: "price_fixture" }] }} />);
        fireEvent.click(screen.getByRole("button", { name: "library.addToCart" }));
        expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({ editionId: "print", editionName: "Printed", title: "Guide - Printed", price: 45, requiresShipping: true, stripePriceId: "price_fixture" }));
    });
    it("requires choosing among multiple editions before adding", () => {
        render(<FeaturedProduct product={{ ...product, format: "print", editions: [
            { id: "print", name: "Print", format: "print", price: 45 }, { id: "digital", name: "Digital", format: "digital", price: 30 },
        ] }} />);
        expect(screen.queryByRole("button", { name: "library.addToCart" })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "library.chooseFormat" })).toHaveAttribute("href", "/shop/guide");
        expect(mocks.add).not.toHaveBeenCalled();
    });
    it("uses native radio selection with edition language and price", () => {
        const select = vi.fn();
        const editions = [{ id: "en", name: "English PDF", price: 30, format: "digital", language: "en" as const, description: "Download" },
            { id: "es", name: "Spanish PDF", price: 35, format: "digital", language: "es" as const }];
        const view = render(<ProductOfferSelector editions={editions} selectedId="en" groupId="edition" onSelect={select} />);
        const radios = screen.getAllByRole("radio");
        expect(radios[0]).toBeChecked();
        expect(radios[1]).toHaveAttribute("data-edition-price", "35");
        fireEvent.click(radios[1]);
        expect(select).toHaveBeenCalledWith("es");
        view.rerender(<ProductOfferSelector editions={editions} selectedId="es" groupId="edition" onSelect={select} />);
        expect(radios[1]).toBeChecked();
        expect(screen.getByText("Spanish")).toBeInTheDocument();
    });
    it.each([undefined, "product-id"])("adds transaction cards with an id/slug fallback: %s", id => {
        vi.useFakeTimers();
        render(<TransactionCard id={id} slug="guide" title="Guide" image="/guide.jpg" format="digital" price={30} compareAtPrice={50} features={["A", "", "B", "C", "Omitted"]} />);
        expect(screen.queryByText("Omitted")).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "securePurchase" }));
        expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({ productId: id || "guide", price: 30 }));
        expect(screen.getByRole("button", { name: "Added to Cart" })).toBeInTheDocument();
        act(() => vi.advanceTimersByTime(500));
        expect(mocks.toggle).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole("button", { name: "View Cart" }));
        expect(mocks.toggle).toHaveBeenCalledTimes(2);
    });
});
describe("product preview and sticky action", () => {
    it("renders actual preview alternatives and updates scroll bounds", () => {
        const view = render(<ProductPreview title="Guide" images={["/one.jpg", "/two.jpg"]} />);
        expect(screen.getByRole("img", { name: "Guide Preview 2" })).toHaveAttribute("src", "/two.jpg");
        const track = view.container.querySelector(".overflow-x-auto") as HTMLElement;
        track.scrollBy = vi.fn();
        Object.defineProperties(track, { clientWidth: { value: 300 }, scrollWidth: { value: 900 } });
        const [left, right] = screen.getAllByRole("button");
        expect(left).toBeDisabled();
        fireEvent.click(right);
        expect(track.scrollBy).toHaveBeenCalledWith({ left: 200, behavior: "smooth" });
        track.scrollLeft = 600;
        fireEvent.scroll(track);
        expect(right).toBeDisabled();
        fireEvent.click(left);
        expect(track.scrollBy).toHaveBeenCalledWith({ left: -200, behavior: "smooth" });
        view.rerender(<ProductPreview title="Guide" />);
        expect(screen.queryByRole("img")).not.toBeInTheDocument();
        expect(screen.getByText("Sample Page 4")).toBeInTheDocument();
    });
    it("hides sticky purchase while the main action or a late footer is visible", async () => {
        const callbacks = new Map<Element, IntersectionObserverCallback>();
        const disconnect = vi.fn();
        vi.stubGlobal("IntersectionObserver", class {
            constructor(private callback: IntersectionObserverCallback) {}
            observe = (element: Element) => callbacks.set(element, this.callback);
            disconnect = disconnect;
        });
        const add = vi.fn();
        const view = render(<><div id="product-add-to-cart" /><StickyBuyBar price={30} format="Digital" onAddToCart={add} /></>);
        fireEvent.click(screen.getByRole("button"));
        expect(add).toHaveBeenCalledOnce();
        const visible = (element: Element, isIntersecting: boolean) => act(() => callbacks.get(element)!([{ target: element, isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver));
        const main = document.getElementById("product-add-to-cart")!;
        visible(main, true);
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
        visible(main, false);
        const footer = document.createElement("footer");
        footer.id = "site-footer";
        await act(async () => { document.body.append(footer); });
        visible(footer, true);
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
        visible(footer, false);
        expect(screen.getByRole("complementary")).toBeInTheDocument();
        view.unmount();
        footer.remove();
        expect(disconnect).toHaveBeenCalledTimes(2);
    });
    it("respects disabled purchase without a main action", () => {
        const add = vi.fn();
        render(<StickyBuyBar price={0} format="Pending" disabled onAddToCart={add} />);
        expect(screen.getByRole("button")).toBeDisabled();
        fireEvent.click(screen.getByRole("button"));
        expect(add).not.toHaveBeenCalled();
    });
});
