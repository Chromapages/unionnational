import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redirect } from "next/navigation";
import BlueprintSuccessPage from "./page";

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("SHOP_PAYMENTS_ENABLED", "true"); });
afterEach(() => vi.unstubAllEnvs());

describe("legacy blueprint confirmation", () => {
    it.each(["en", "es"])("redirects disabled %s receipts before reading the query", async locale => {
        vi.stubEnv("SHOP_PAYMENTS_ENABLED", undefined);
        const readSearch = vi.fn(() => { throw new Error("Disabled receipt read buyer data"); });
        await BlueprintSuccessPage({ params: Promise.resolve({ locale }), searchParams: { then: readSearch } as unknown as Promise<{ session_id?: string }> });
        expect(redirect).toHaveBeenCalledWith(`/${locale}/contact`);
        expect(readSearch).not.toHaveBeenCalled();
    });
    it("passes a session to the paid-order verification page in the same locale", async () => {
        await BlueprintSuccessPage({
            params: Promise.resolve({ locale: "es" }),
            searchParams: Promise.resolve({ session_id: "cs_test_order123" }),
        });
        expect(redirect).toHaveBeenCalledWith("/es/shop/success?session_id=cs_test_order123");
    });

    it.each([undefined, "//other.example", "not-a-session"])("cannot show confirmation without a valid session identifier", async (session_id) => {
        vi.mocked(redirect).mockClear();
        await BlueprintSuccessPage({
            params: Promise.resolve({ locale: "en" }),
            searchParams: Promise.resolve({ session_id }),
        });
        expect(redirect).toHaveBeenCalledWith("/en/shop/success");
    });
});
