import { beforeEach, describe, expect, it } from "vitest";
import { useWishlistStore } from "./useWishlistStore";
const item = { id: "fixture", slug: "guide", title: "Guide", price: 30, image: "/guide.jpg", format: "pdf" };
beforeEach(() => { localStorage.clear(); useWishlistStore.setState({ items: [] }); });
describe("persistent wishlist", () => {
    it("deduplicates adds and removes only the selected item", () => {
        const store = useWishlistStore.getState();
        store.addItem(item);
        store.addItem(item);
        store.addItem({ ...item, id: "other" });
        expect(useWishlistStore.getState().items).toHaveLength(2);
        expect(store.isWishlisted("fixture")).toBe(true);
        store.removeItem("fixture");
        expect(store.isWishlisted("fixture")).toBe(false);
        expect(store.isWishlisted("other")).toBe(true);
    });
    it("toggles both ways and rehydrates a saved selection", async () => {
        const store = useWishlistStore.getState();
        store.toggleItem(item);
        const saved = localStorage.getItem("unt-wishlist");
        expect(store.isWishlisted(item.id)).toBe(true);
        store.toggleItem(item);
        expect(store.isWishlisted(item.id)).toBe(false);
        expect(saved).toBeTruthy();
        localStorage.setItem("unt-wishlist", saved!);
        await useWishlistStore.persist.rehydrate();
        expect(useWishlistStore.getState().items).toEqual([item]);
    });
});
