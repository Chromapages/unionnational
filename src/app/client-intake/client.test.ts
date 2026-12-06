import { afterEach, describe, expect, it, vi } from "vitest";
import { PortalError, portalRequest, post } from "./client";

afterEach(() => vi.unstubAllGlobals());

describe("private portal transport", () => {
    it("uses uncached requests and JSON only when a body is supplied", async () => {
        const fetch = vi.fn().mockImplementation(async () => Response.json({ accepted: true }));
        vi.stubGlobal("fetch", fetch);
        expect(await portalRequest("auth/sign-out", post())).toEqual({ accepted: true });
        expect(fetch).toHaveBeenCalledWith("/client-intake/api/auth/sign-out", { method: "POST", cache: "no-store" });
        await portalRequest("cases/example/details", post({ fullName: "Synthetic Client" }));
        expect(fetch.mock.lastCall?.[1]).toEqual({
            method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
            body: '{"fullName":"Synthetic Client"}',
        });
    });
    it.each([
        [401, { error: "Session expired" }, "Session expired"],
        [500, null, "The portal is unavailable"],
        [200, null, "The portal is unavailable"],
    ])("retains status %s while handling unavailable JSON", async (status, body, message) => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(body ? Response.json(body, { status }) : new Response("not JSON", { status })));
        await expect(portalRequest("session")).rejects.toMatchObject({ status, message: expect.stringContaining(message) });
    });
    it("turns network failures into a recoverable message without leaking internals", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private diagnostic")));
        await expect(portalRequest("session")).rejects.toBeInstanceOf(PortalError);
        await expect(portalRequest("session")).rejects.toMatchObject({ status: 0, message: expect.stringContaining("Check your connection") });
    });
});
