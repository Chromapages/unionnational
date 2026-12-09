import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLineItem } from "@/lib/shop/types";
import { CONSTRUCTION_BLUEPRINT_SLUG } from "@/lib/shop/commerce";
import { META_ADD_TO_CART } from "@/lib/analytics/meta-browser-events";

interface CartStore {
    items: CartLineItem[];
    isOpen: boolean;
    totalItems: number;
    totalPrice: number;
    addItem: (item: Omit<CartLineItem, "quantity">) => void;
    removeItem: (id: string) => void;
    removeProductItems: (productId: string) => void;
    updateQuantity: (id: string, quantity: number) => void;
    applyQuotedPrices: (prices: ReadonlyMap<string, number>) => void;
    clearCart: () => void;
    setIsOpen: (isOpen: boolean) => void;
    toggleCart: () => void;
}

const calculateCartTotals = (items: CartLineItem[]) => ({
    totalItems: items.reduce((acc, item) => acc + item.quantity, 0),
    totalPrice: items.reduce((acc, item) => acc + Math.round(item.price * 100) * item.quantity, 0) / 100,
});

const isValidPersistedCartItem = (item: Partial<CartLineItem> | null): item is CartLineItem =>
    item !== null &&
    typeof item.id === "string" &&
    typeof item.productId === "string" &&
    typeof item.slug === "string" &&
    typeof item.title === "string" &&
    typeof item.price === "number" &&
    Number.isFinite(item.price) && item.price >= 0 && Number.isSafeInteger(Math.round(item.price * 100) * 99) &&
    typeof item.image === "string" &&
    typeof item.format === "string" &&
    typeof item.quantity === "number" &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0 && item.quantity <= 99;

export const useCartStore = create<CartStore>()(
    persist(
        (set, get) => ({
            items: [],
            isOpen: false,
            totalItems: 0,
            totalPrice: 0,

            addItem: (item) => {
                const currentItems = get().items;
                const existingItem = currentItems.find((i) => i.id === item.id);
                let newItems;

                if (existingItem) {
                    newItems = currentItems.map((i) =>
                        i.id === item.id ? { ...i, ...item, quantity: Math.min(99, i.quantity + 1) } : i
                    );
                } else {
                    newItems = [...currentItems, { ...item, quantity: 1 }];
                }

                set({
                    items: newItems,
                    ...calculateCartTotals(newItems),
                });
                if ((existingItem?.quantity ?? 0) < 99 && typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent(META_ADD_TO_CART, { detail: item.slug }));
                }
            },

            removeItem: (id) => {
                const newItems = get().items.filter((i) => i.id !== id);
                set({
                    items: newItems,
                    ...calculateCartTotals(newItems),
                });
            },

            removeProductItems: (productId) => {
                const newItems = get().items.filter((i) => i.productId !== productId);
                set({
                    items: newItems,
                    ...calculateCartTotals(newItems),
                });
            },

            updateQuantity: (id, quantity) => {
                if (!Number.isInteger(quantity) || quantity > 99) return;
                if (quantity <= 0) {
                    get().removeItem(id);
                    return;
                }
                const newItems = get().items.map((i) =>
                    i.id === id ? { ...i, quantity } : i
                );
                set({
                    items: newItems,
                    ...calculateCartTotals(newItems),
                });
            },

            applyQuotedPrices: (prices) => set(({ items }) => {
                const updated = items.map(item => {
                    const cents = prices.get(item.id);
                    return cents === undefined ? item : { ...item, price: cents / 100 };
                });
                return { items: updated, ...calculateCartTotals(updated) };
            }),

            clearCart: () => set({ items: [], totalItems: 0, totalPrice: 0 }),

            setIsOpen: (isOpen) => set({ isOpen }),

            toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),
        }),
        {
            name: "union-national-cart",
            version: 3,
            partialize: ({ items }) => ({ items }),
            merge: (persisted, current) => {
                const candidate = (persisted as Partial<CartStore> | undefined)?.items;
                const items = Array.isArray(candidate)
                    ? candidate.filter(item => isValidPersistedCartItem(item) && item.slug !== CONSTRUCTION_BLUEPRINT_SLUG)
                    : current.items;
                return { ...current, items, ...calculateCartTotals(items) };
            },
            migrate: (persisted) => persisted as { items: CartLineItem[] },
        }
    )
);
