import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { portalStore } from "./store";

const userId = "10000000-0000-4000-a000-000000000001";
const caseId = "20000000-0000-4000-a000-000000000001";
const documentId = "30000000-0000-4000-a000-000000000001";
const config = { supabaseUrl: "https://intake.example.test/", serviceKey: "synthetic-service-key" };
const store = portalStore(config, userId);
const fetchMock = vi.fn<typeof fetch>();
const file = { name: "example.pdf", category: "w2", mime: "application/pdf" } as const;
const details = {
    fullName: "Synthetic Client", phone: "5551234567", email: "client@example.test",
    street: "1 Fixture Street", city: "Test City", region: "UT", postalCode: "84000",
    filingStatus: "Single", notes: "",
};

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

it("sends only the selected view of a file's bytes and disallows cached or redirected credentialed requests", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(true));
    const bytes = Uint8Array.of(7, 0, 128, 255, 9).subarray(1, 4);

    await expect(store.upload(caseId, { ...file, bytes })).resolves.toBe(true);

    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("https://intake.example.test/rest/v1/rpc/client_intake_upload");
    expect(request).toMatchObject({
        cache: "no-store",
        redirect: "error",
        headers: { apikey: config.serviceKey, Authorization: `Bearer ${config.serviceKey}` },
    });
    expect(JSON.parse(String(request?.body))).toMatchObject({
        p_user_id: userId, p_case_id: caseId, p_base64: "AID/",
    });
});

it("returns bytes, not provider base64, for a downloaded file including line-wrapped base64", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ name: file.name, mime: file.mime, base64: "AI\nD/" }));

    const downloaded = await store.download(caseId, documentId);
    expect(downloaded).toEqual({ name: file.name, mime: file.mime, bytes: Buffer.from([0, 128, 255]) });
});

it("handles an inaccessible case without conflating it with a PostgREST error", async () => {
    const outage = new Response("private backend diagnostic", { status: 404 });
    fetchMock.mockResolvedValueOnce(Response.json(null)).mockResolvedValueOnce(Response.json(false))
        .mockResolvedValueOnce(outage);

    await expect(store.case(caseId)).resolves.toBeNull();
    await expect(store.submit(caseId, details)).resolves.toBe(false);
    await expect(store.case(caseId)).rejects.toThrow(/^Tax portal storage unavailable\.$/);
});

it("uses the worker-scoped upload RPC when storing a file for the Mac", async () => {
    const workerId = "40000000-0000-4000-a000-000000000001";
    fetchMock.mockResolvedValueOnce(Response.json(true));
    await expect(store.upload(caseId, { ...file, bytes: Uint8Array.of(1, 2, 3) }, workerId)).resolves.toBe(true);
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("https://intake.example.test/rest/v1/rpc/client_intake_upload_for_mac");
    expect(JSON.parse(String(request?.body))).toMatchObject({
        p_user_id: userId, p_case_id: caseId, p_base64: "AQID", p_worker_id: workerId,
    });
});

it("submits the final details and verified actor in one RPC", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(true));
    await expect(store.submit(caseId, details)).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("https://intake.example.test/rest/v1/rpc/client_intake_submit_details");
    expect(JSON.parse(String(request?.body))).toEqual({
        p_user_id: userId, p_case_id: caseId, p_full_name: details.fullName,
        p_phone: details.phone, p_email: details.email, p_street: details.street,
        p_city: details.city, p_region: details.region, p_postal_code: details.postalCode,
        p_filing_status: details.filingStatus, p_notes: details.notes,
    });
});

it("does not surface sensitive diagnostics from network or JSON errors", async () => {
    fetchMock.mockRejectedValueOnce(new Error("sensitive internal hostname"))
        .mockResolvedValueOnce(new Response("private backend diagnostic"));

    await expect(store.list()).rejects.toThrow(/^Tax portal storage unavailable\.$/);
    await expect(store.list()).rejects.toThrow(/^Tax portal storage unavailable\.$/);
});

it("rejects malformed identifiers and empty or oversized files without calling the provider", async () => {
    await expect(store.case("not-a-case-id")).resolves.toBeNull();
    await expect(store.download(caseId, "not-a-document-id")).resolves.toBeNull();
    await expect(store.upload(caseId, { ...file, bytes: new Uint8Array() })).resolves.toBe(false);
    await expect(store.upload(caseId, { ...file, bytes: new Uint8Array(5 * 1024 * 1024 + 1) })).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
});
