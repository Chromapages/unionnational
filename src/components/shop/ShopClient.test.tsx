import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShopClient } from "./ShopClient";
const mocks = vi.hoisted(() => ({ params: new URLSearchParams(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => mocks.params }));
vi.mock("@/i18n/navigation", () => ({ usePathname: () => "/shop", useRouter: () => ({ replace: mocks.replace }) }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("framer-motion", () => ({
    motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("./ProductGrid", () => ({ ProductGrid: ({ products }: { products: { _id: string; title: string }[] }) =>
    <ul aria-label="Products">{products.map(product => <li key={product._id}>{product.title}</li>)}</ul> }));
const products = [
    { _id: "a", title: "Zebra guide", slug: "zebra", shortDescription: "Tax strategy", category: "ebook", price: 30, format: "pdf", isFeatured: false },
    { _id: "b", title: "Alpha template", slug: "alpha", shortDescription: "Cash planning", category: "template", price: 10, format: "xlsx", rating: 4, isFeatured: true },
    { _id: "c", title: "Middle course", slug: "middle", shortDescription: "TAX workshop", category: "course", price: 20, format: "video", rating: 5, isFeatured: false },
];
beforeEach(() => { mocks.params = new URLSearchParams(); mocks.replace.mockReset(); });
afterEach(cleanup);
describe("URL-driven shop catalog", () => {
    it.each([
        ["featured", ["Alpha template", "Zebra guide", "Middle course"]],
        ["price-asc", ["Alpha template", "Middle course", "Zebra guide"]],
        ["price-desc", ["Zebra guide", "Middle course", "Alpha template"]],
        ["rating", ["Middle course", "Alpha template", "Zebra guide"]],
        ["title", ["Alpha template", "Middle course", "Zebra guide"]],
        ["unknown", ["Alpha template", "Zebra guide", "Middle course"]],
    ])("orders by %s without mutating the source catalog", (sort, expected) => {
        mocks.params.set("sort", sort);
        render(<ShopClient products={products} />);
        expect(screen.getAllByRole("listitem").map(item => item.textContent)).toEqual(expected);
        expect(products.map(product => product._id)).toEqual(["a", "b", "c"]);
    });
    it.each([
        ["q=tAx", ["Zebra guide", "Middle course"]],
        ["q=ALPHA", ["Alpha template"]],
        ["category=course&q=tax", ["Middle course"]],
        ["category=ebook&q=cash", []],
    ])("combines category and case-insensitive title/description search: %s", (params, expected) => {
        mocks.params = new URLSearchParams(params);
        render(<ShopClient products={products} />);
        expect(screen.queryAllByRole("listitem").map(item => item.textContent)).toEqual(expected);
        expect(Boolean(screen.queryByText("mobileEmpty"))).toBe(expected.length === 0);
    });
    it("preserves unrelated URL state while changing search, category and sort", () => {
        mocks.params = new URLSearchParams("q=tax&sort=rating&campaign=fixture");
        const view = render(<ShopClient products={products} />);
        fireEvent.click(screen.getByRole("button", { name: "ebook" }));
        expect(mocks.replace).toHaveBeenLastCalledWith("/shop?q=tax&sort=rating&campaign=fixture&category=ebook", { scroll: false });
        mocks.params.set("category", "ebook");
        view.rerender(<ShopClient products={products} />);
        fireEvent.click(screen.getByRole("button", { name: "all" }));
        expect(mocks.replace).toHaveBeenLastCalledWith("/shop?q=tax&sort=rating&campaign=fixture", { scroll: false });
        fireEvent.change(screen.getByRole("textbox"), { target: { value: "cash" } });
        expect(mocks.replace).toHaveBeenLastCalledWith("/shop?q=cash&sort=rating&campaign=fixture&category=ebook", { scroll: false });
        fireEvent.change(screen.getByRole("combobox"), { target: { value: "featured" } });
        expect(mocks.replace).toHaveBeenLastCalledWith("/shop?q=tax&campaign=fixture&category=ebook", { scroll: false });
    });
    it("clears empty results and returns default sorting to the bare shop URL", () => {
        mocks.params = new URLSearchParams("category=unknown&q=none");
        const view = render(<ShopClient products={products} />);
        fireEvent.click(screen.getByRole("button", { name: "clear" }));
        expect(mocks.replace).toHaveBeenLastCalledWith("/shop?q=", { scroll: false });
        mocks.params = new URLSearchParams("sort=title");
        view.rerender(<ShopClient products={products} />);
        fireEvent.change(screen.getByRole("combobox"), { target: { value: "featured" } });
        expect(mocks.replace).toHaveBeenLastCalledWith("/shop", { scroll: false });
    });
    it("renders stable placeholders on the server before URL state is available", () => {
        const html = renderToString(<ShopClient products={products} />);
        expect(html).not.toContain("Zebra guide");
        expect(html).toContain("min-h-[600px]");
    });
});
