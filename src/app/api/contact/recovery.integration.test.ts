import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Real API -> action -> ingress -> delivery; only configuration, quota and receiver are synthetic.
const fixture = vi.hoisted(() => ({
    headers: new Headers({ origin: "https://contact.example.test", "content-type": "application/json" }),
    rate: vi.fn(), receiver: vi.fn(), warn: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => fixture.headers }));
vi.mock("@/lib/config/env", () => ({ getEnv: (key: string) => ({
    NEXT_PUBLIC_BASE_URL: "https://contact.example.test",
    GHL_WEBHOOK_URL: "https://receiver.example.test/contact",
})[key] }));
vi.mock("@/lib/security/rate-limiter", () => ({
    contactRateLimitKey: (email: string) => `synthetic:${email}`,
    checkRateLimit: fixture.rate,
}));
vi.mock("@/lib/observability/logger", () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: fixture.warn } }));

beforeEach(() => {
    vi.resetModules();
    fixture.rate.mockReset().mockResolvedValue({ success: true, resetTime: Date.now() + 60_000 });
    fixture.receiver.mockReset().mockResolvedValue(new Response(null, { status: 202 }));
    fixture.warn.mockClear();
    vi.stubGlobal("fetch", fixture.receiver);
});
afterEach(() => vi.unstubAllGlobals());

function answers() {
    return { submissionId: crypto.randomUUID(), goal: "tax-reduction", clientType: "business", firstName: "Synthetic", lastName: "Contact", email: "synthetic@example.test", message: "Original answers", privacy: "true", locale: "en" };
}
async function post(data: ReturnType<typeof answers>) {
    const { POST } = await import("./route");
    return POST(new Request("https://contact.example.test/api/contact", { method: "POST", headers: fixture.headers, body: JSON.stringify(data) }));
}

describe("synthetic Contact recovery across the delivery boundary", () => {
    it("delivers normally, deduplicates exact retries and rejects changed answers on an accepted identity", async () => {
        const data = answers();
        expect(await (await post(data)).json()).toEqual({ acknowledged: true });
        expect(await (await post(data)).json()).toEqual({ acknowledged: true });
        expect((await post({ ...data, message: "Changed answers" })).status).toBe(409);
        expect(fixture.receiver).toHaveBeenCalledOnce();
        expect(fixture.receiver.mock.calls[0][0]).toBe("https://receiver.example.test/contact");
    });

    it("allows changed answers with the same ID after a pre-delivery quota rejection", async () => {
        const data = answers();
        fixture.rate.mockResolvedValueOnce({ success: false, resetTime: Date.now() + 60_000 });
        expect((await post(data)).status).toBe(400);
        expect(fixture.receiver).not.toHaveBeenCalled();
        expect(await (await post({ ...data, message: "Corrected answers" })).json()).toEqual({ acknowledged: true });
        expect(fixture.receiver).toHaveBeenCalledOnce();
        expect(JSON.parse(fixture.receiver.mock.calls[0][1].body).intent.message).toBe("Corrected answers");
    });

    it("holds pending and uncertain requests, rejects changed answers, then recovers only after receiver evidence", async () => {
        const data = answers();
        const pending = Promise.withResolvers<Response>();
        fixture.receiver.mockReturnValueOnce(pending.promise);
        const first = post(data);
        await vi.waitFor(() => expect(fixture.receiver).toHaveBeenCalledOnce());
        expect((await post(data)).status).toBe(503);
        expect((await post({ ...data, message: "Changed while pending" })).status).toBe(409);
        pending.reject(new TypeError("Synthetic lost acknowledgement"));
        expect((await first).status).toBe(503);
        expect((await post(data)).status).toBe(503);
        expect((await post({ ...data, message: "Changed while uncertain" })).status).toBe(409);
        expect(fixture.receiver).toHaveBeenCalledOnce();
        const receipt = fixture.warn.mock.calls.find(([, context]) => context?.receipt)?.[1].receipt;
        const { reconcileLeadDelivery } = await import("@/lib/leads/delivery");
        expect(await reconcileLeadDelivery(receipt, "accepted", "synthetic receiver acknowledgement")).toBe(true);
        expect(await (await post(data)).json()).toEqual({ acknowledged: true });
        expect(fixture.receiver).toHaveBeenCalledOnce();
    });

    it("resends the exact payload only after an operator proves non-delivery", async () => {
        const data = answers();
        fixture.receiver.mockRejectedValueOnce(new TypeError("Synthetic transport failure"));
        expect((await post(data)).status).toBe(503);
        const receipt = fixture.warn.mock.calls.find(([, context]) => context?.receipt)?.[1].receipt;
        const { reconcileLeadDelivery } = await import("@/lib/leads/delivery");
        expect(await reconcileLeadDelivery(receipt, "not_delivered", "synthetic confirmed non-delivery")).toBe(true);
        expect((await post({ ...data, message: "Changed answers" })).status).toBe(409);
        expect(await (await post(data)).json()).toEqual({ acknowledged: true });
        expect(fixture.receiver).toHaveBeenCalledTimes(2);
    });
});
