import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { beginCheckout, quotePrices } from "./checkout-client";
import type { CartLineItem } from "./types";

const item: CartLineItem = {
    id: "book", productId: "book", slug: "book", title: "Book",
    price: 49, image: "", format: "digital", quantity: 1,
};

const accepted = () => Response.json({ ok: true, redirectUrl: "https://checkout.stripe.com/c/pay/cs_test_fixture" });
const fetchMock = vi.fn();
beforeEach(() => {
    fetchMock.mockReset();
    sessionStorage.clear();
    vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

it.each(["en", "es"])("sends the %s page locale into checkout", async (locale) => {
    document.documentElement.lang = locale;
    fetchMock.mockResolvedValueOnce(accepted());
    await beginCheckout([item]);
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(sent).toMatchObject({ locale, items: [{ expectedUnitAmount: 4900 }] });
    expect(sent.requestId).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i);
});

it("reuses the attempt after a connection failure and uses a new attempt for an explicitly accepted quote", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("network"));
    await expect(beginCheckout([item], "es")).rejects.toThrow("network");
    const original = JSON.parse(fetchMock.mock.calls[0][1].body);
    vi.resetModules();
    // Reimport to exercise a new page module recovering the pending attempt from session storage.
    const { beginCheckout: afterReload } = await import("./checkout-client");
    fetchMock.mockResolvedValueOnce(Response.json({ ok: false, code: "CART_REQUOTE" }, { status: 409 }));
    await afterReload([item], "es");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual(original);
    fetchMock.mockResolvedValueOnce(accepted());
    await afterReload([{ ...item, price: 48.75 }], "es");
    const updated = JSON.parse(fetchMock.mock.calls[2][1].body);
    expect(updated.requestId).not.toBe(original.requestId);
    expect(updated.items[0].expectedUnitAmount).toBe(4875);
});

it("does not silently rotate a conflicted or expired ambiguous attempt", async () => {
    vi.useFakeTimers();
    try {
        const conflict = { ok: false, code: "CHECKOUT_ATTEMPT_CONFLICT" };
        fetchMock.mockImplementation(() => Promise.resolve(Response.json(conflict, { status: 409 })));
        await expect(beginCheckout([item], "en")).resolves.toEqual(conflict);
        await expect(beginCheckout([item], "en")).resolves.toEqual(conflict);
        expect(fetchMock.mock.calls[1][1].body).toBe(fetchMock.mock.calls[0][1].body);
        vi.setSystemTime(Date.now() + 24 * 60 * 60_000);
        await expect(beginCheckout([item], "en")).resolves.toEqual(conflict);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
        vi.useRealTimers();
    }
});

it.each(["https://checkout.stripe.com.example.test", "http://checkout.stripe.com", "https://account@checkout.stripe.com/pay"])(
    "never redirects checkout to %s", async redirectUrl => {
        fetchMock.mockResolvedValueOnce(Response.json({ ok: true, redirectUrl }));
        expect(await beginCheckout([item], "en")).toEqual({ ok: false, code: "CHECKOUT_ERROR" });
    },
);

it("rejects a quote for a different line, quantity, or invalid amount", () => {
    const valid = { productId: "book", slug: "book", quantity: 1, unitAmount: 3495 };
    expect(quotePrices({ currency: "USD", items: [valid] }, [item])?.get(item.id)).toBe(3495);
    for (const invalid of [{ ...valid, productId: "unrelated" }, { ...valid, quantity: 2 }, { ...valid, unitAmount: -500 }, { ...valid, unitAmount: 299.99 }]) {
        expect(quotePrices({ currency: "USD", items: [invalid] }, [item])).toBeNull();
    }
});
