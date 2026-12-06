import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClientIntake } from "./ClientIntake";
import { Cases } from "./Cases";
import { SelfService } from "./SelfService";
import type { PortalCase } from "@/lib/client-intake/store";

const details = {
    fullName: "Synthetic Client", email: "client@example.test", phone: "5551234567",
    street: "1 Fixture Street", city: "Test City", region: "UT", postalCode: "84000",
    filingStatus: "Single", notes: "Synthetic note",
};
const doc = { id: "file-1", name: "fixture.pdf", category: "w2", size: 1025, stored: true };
const fetchMock = vi.fn();
let intake: PortalCase;
beforeEach(() => {
    intake = { id: "case-1", taxYear: 2026, status: "draft", role: "client", details, documents: [] } as unknown as PortalCase;
    fetchMock.mockReset().mockImplementation(async (url: string) => {
        if (url.endsWith("/session")) return Response.json({ aal: "aal2", factor: true });
        if (url.endsWith("/cases")) return Response.json({ cases: [
            { id: "case-1", taxYear: 2026, status: intake.status, role: intake.role, clientName: details.fullName },
            { id: "case-2", taxYear: 2025, status: "submitted", role: "preparer" },
        ] });
        if (url.endsWith("/cases/case-1")) return Response.json({ intake });
        return Response.json({ ok: true });
    });
    vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const requested = (suffix: string) => fetchMock.mock.calls.filter(([url]) => String(url).endsWith(suffix));
async function openIntake() {
    await userEvent.click(await screen.findByRole("button", { name: "Open 2026 intake for Synthetic Client" }));
    await expect(screen.findByRole("heading", { name: "Tax year 2026" })).resolves.toHaveFocus();
}

describe("portal authentication UI", () => {
    it("requests a self-service link and verifies it only after the client confirms", async () => {
        fetchMock.mockResolvedValueOnce(Response.json({ aal: null }));
        const first = render(<ClientIntake available selfServiceTaxYear={2026} />);
        await userEvent.type(await screen.findByRole("textbox", { name: "Email address" }), details.email);
        await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
        await screen.findByText(/open it in this browser/);
        expect(requested("/auth/send-link")).toHaveLength(1);
        first.unmount();

        const href = window.location.href;
        const tokenHash = "a".repeat(56);
        try {
            window.history.replaceState(null, "", `#intake-token=${tokenHash}`);
            fetchMock.mockResolvedValueOnce(Response.json({ aal: null }));
            render(<ClientIntake available selfServiceTaxYear={2026} />);
            await screen.findByRole("heading", { name: "Confirm sign-in" });
            expect(requested("/auth/verify-link")).toHaveLength(0);
            fetchMock.mockResolvedValueOnce(Response.json({ factor: "existing-factor" }));
            await userEvent.click(screen.getByRole("button", { name: "Continue sign-in" }));
            await screen.findByRole("button", { name: "Start or resume intake" });
            expect(JSON.parse(requested("/auth/verify-link")[0][1].body)).toEqual({ tokenHash });
            expect(window.location.hash).toBe("");
            expect(requested("/cases")).toHaveLength(0);
        } finally {
            window.history.replaceState(null, "", href);
        }
    });

    it("makes no requests on the wrong host or when configuration is unavailable", () => {
        render(<ClientIntake available={false} />);
        expect(screen.getByRole("heading", { name: "Client intake is unavailable" })).toBeVisible();
        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
        expect(fetchMock).not.toHaveBeenCalled();
    });
    it("completes invitation, enrollment and step-up before exposing cases, then clears setup on sign-out", async () => {
        fetchMock.mockResolvedValueOnce(Response.json({ aal: null, factor: false }));
        render(<ClientIntake available />);
        await userEvent.type(await screen.findByRole("textbox", { name: "Email address" }), "client@example.test");
        await userEvent.click(screen.getByRole("button", { name: "Send sign-in code" }));
        await userEvent.type(await screen.findByRole("textbox", { name: "Email code" }), "123456");
        await userEvent.click(screen.getByRole("button", { name: "Verify code" }));
        await screen.findByRole("heading", { name: "Set up an authenticator" });
        expect(requested("/cases")).toHaveLength(0);
        fetchMock.mockResolvedValueOnce(Response.json({ secret: "SYNTHETICSETUP", factorId: "factor-fixture" }));
        await userEvent.click(screen.getByRole("button", { name: "Get setup key" }));
        expect(await screen.findByText("SYNTHETICSETUP")).toBeVisible();
        await userEvent.type(screen.getByRole("textbox", { name: "Authenticator code" }), "654321");
        await userEvent.click(screen.getByRole("button", { name: "Verify code" }));
        await screen.findByRole("heading", { name: "Available intakes" });
        expect(JSON.parse(requested("/auth/verify-factor")[0][1].body)).toEqual({ code: "654321", factorId: "factor-fixture" });
        expect(screen.queryByText("SYNTHETICSETUP")).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
        expect(await screen.findByRole("textbox", { name: "Email address" })).toHaveValue("");
        expect(requested("/auth/sign-out")).toHaveLength(1);
    });
    it.each([true, false])("resumes a first-factor session without exposing cases (enrolled=%s)", async factor => {
        fetchMock.mockResolvedValueOnce(Response.json({ aal: "aal1", factor }));
        render(<ClientIntake available />);
        await screen.findByRole("heading", { name: factor ? "Verify your authenticator" : "Set up an authenticator" });
        expect(requested("/cases")).toHaveLength(0);
    });
    it("supports email correction and existing-factor verification without an enrollment key", async () => {
        fetchMock.mockResolvedValueOnce(Response.json({ aal: null }));
        render(<ClientIntake available />);
        await userEvent.type(await screen.findByRole("textbox", { name: "Email address" }), "first@example.test");
        await userEvent.click(screen.getByRole("button", { name: "Send sign-in code" }));
        await userEvent.click(await screen.findByRole("button", { name: "Change email or resend" }));
        const email = screen.getByRole("textbox", { name: "Email address" });
        expect(email).toHaveValue("first@example.test");
        await userEvent.clear(email);
        await userEvent.type(email, "second@example.test");
        await userEvent.click(screen.getByRole("button", { name: "Send sign-in code" }));
        fetchMock.mockResolvedValueOnce(Response.json({ factor: "existing-factor" }));
        await userEvent.type(await screen.findByRole("textbox", { name: "Email code" }), "123456");
        await userEvent.click(screen.getByRole("button", { name: "Verify code" }));
        await userEvent.type(await screen.findByRole("textbox", { name: "Authenticator code" }), "654321");
        await userEvent.click(screen.getByRole("button", { name: "Verify code" }));
        await screen.findByRole("heading", { name: "Available intakes" });
        expect(JSON.parse(requested("/auth/verify-code")[0][1].body)).toEqual({ email: "second@example.test", code: "123456" });
        expect(JSON.parse(requested("/auth/verify-factor")[0][1].body)).toEqual({ code: "654321" });
    });
    it("shows session failures and prevents duplicate submissions while a request is pending", async () => {
        fetchMock.mockRejectedValueOnce(new Error("offline"));
        render(<ClientIntake available />);
        expect(await screen.findByRole("alert")).toHaveTextContent("Check your connection");
        await userEvent.type(screen.getByRole("textbox", { name: "Email address" }), "client@example.test");
        let finish!: (response: Response) => void;
        fetchMock.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
        await userEvent.click(screen.getByRole("button", { name: "Send sign-in code" }));
        expect(screen.getByRole("button", { name: "Please wait…" })).toBeDisabled();
        await act(async () => finish(Response.json({ error: "Try again" }, { status: 429 })));
        expect(await screen.findByRole("alert")).toHaveTextContent("Try again");
        expect(screen.getByRole("textbox", { name: "Email address" })).toHaveValue("client@example.test");
        expect(requested("/auth/send-code")).toHaveLength(1);
    });
    it("returns expired cases to sign-in and clears the visible private data", async () => {
        render(<ClientIntake available />);
        await screen.findByRole("button", { name: "Open 2026 intake for Synthetic Client" });
        fetchMock.mockResolvedValueOnce(Response.json({ error: "Expired" }, { status: 401 }));
        await userEvent.click(screen.getByRole("button", { name: "Open 2026 intake for Synthetic Client" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Your session expired");
        expect(screen.queryByText(/Synthetic Client/)).not.toBeInTheDocument();
    });
});

it("starts a private draft without an authenticator prompt and keeps it locked until passkey verification", async () => {
    fetchMock.mockImplementation(async (url: string) => {
        if (url.endsWith("/cases/start")) return Response.json({ caseId: "case-1" });
        return Response.json({ error: "Locked" }, { status: 403 });
    });
    render(<SelfService onExpired={vi.fn()} taxYear={2026} />);
    await userEvent.click(screen.getByRole("button", { name: "Start or resume intake" }));
    expect(await screen.findByRole("button", { name: "Continue with passkey" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /Submit intake|Upload document/ })).not.toBeInTheDocument();
    expect(requested("/passkey/options")).toHaveLength(0);
    expect(requested("/cases/start")).toHaveLength(1);
});

describe("private case journeys", () => {
    it("retries a failed list request and explains an empty assignment", async () => {
        fetchMock.mockRejectedValueOnce(new Error("offline"));
        render(<Cases onExpired={vi.fn()} />);
        await screen.findByRole("alert");
        fetchMock.mockResolvedValueOnce(Response.json({ cases: [] }));
        await userEvent.click(screen.getByRole("button", { name: "Retry" }));
        expect(await screen.findByText(/No intake has been assigned/)).toBeVisible();
    });
    it("saves draft details, submits only on the final action and returns to the updated list", async () => {
        render(<Cases onExpired={vi.fn()} />);
        await openIntake();
        await userEvent.clear(screen.getByRole("textbox", { name: "Full name" }));
        await userEvent.type(screen.getByRole("textbox", { name: "Full name" }), "Changed Fixture");
        await userEvent.click(screen.getByRole("button", { name: "Save details" }));
        await screen.findByText("Contact and filing details saved.");
        expect(JSON.parse(requested("/details")[0][1].body)).toMatchObject({ ...details, fullName: "Changed Fixture" });
        expect(requested("/submit")).toHaveLength(0);
        const original = fetchMock.getMockImplementation()!;
        fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
            if (url.endsWith("/submit")) intake = { ...intake, status: "submitted" };
            return original(url, init);
        });
        await userEvent.click(screen.getByRole("button", { name: "Submit intake" }));
        await screen.findByText("Intake submitted. Your preparer can now review it.");
        expect(requested("/submit")).toHaveLength(1);
        expect(requested("/details")).toHaveLength(1);
        expect(JSON.parse(requested("/submit")[0][1].body)).toMatchObject({ fullName: "Changed Fixture" });
        expect(screen.queryByRole("textbox", { name: "Full name" })).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "All intakes" }));
        expect(screen.getByText("Submitted · Your intake")).toBeVisible();
    });
    it("keeps unsaved details when final validation is rejected", async () => {
        render(<Cases onExpired={vi.fn()} />);
        await openIntake();
        fetchMock.mockResolvedValueOnce(Response.json({ error: "Please correct the phone" }, { status: 400 }));
        await userEvent.click(screen.getByRole("button", { name: "Submit intake" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Please correct the phone");
        expect(screen.getByRole("textbox", { name: "Full name" })).toHaveValue(details.fullName);
        expect(requested("/submit")).toHaveLength(1);
        expect(requested("/details")).toHaveLength(0);
    });
    it("recovers a lost submit response by retrying the same final details without a separate save", async () => {
        render(<Cases onExpired={vi.fn()} />);
        await openIntake();
        fireEvent.change(screen.getByRole("textbox", { name: /^Notes for your preparer/ }), { target: { value: "Final synthetic note" } });
        const original = fetchMock.getMockImplementation()!;
        let lost = true;
        fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
            if (url.endsWith("/submit")) {
                intake = { ...intake, status: "submitted", details: JSON.parse(String(init.body)) };
                if (lost) { lost = false; throw new Error("lost response after commit"); }
            }
            return original(url, init);
        });
        await userEvent.click(screen.getByRole("button", { name: "Submit intake" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Check your connection");
        expect(screen.getByRole("textbox", { name: /^Notes for your preparer/ })).toHaveValue("Final synthetic note");
        await userEvent.click(screen.getByRole("button", { name: "Submit intake" }));
        await screen.findByText("Intake submitted. Your preparer can now review it.");
        expect(requested("/details")).toHaveLength(0);
        const attempts = requested("/submit");
        expect(attempts).toHaveLength(2);
        expect(attempts[0][1].body).toBe(attempts[1][1].body);
        expect(screen.queryByRole("button", { name: "Submit intake" })).not.toBeInTheDocument();
    });
    it.each(["upload", "refresh"])("preserves the selected file after a lost %s response for a safe retry", async failure => {
        render(<Cases onExpired={vi.fn()} />);
        await openIntake();
        await userEvent.selectOptions(screen.getByLabelText("Document type"), "w2");
        const file = new File(["%PDF-1.7 fixture"], "fixture.pdf", { type: "application/pdf" });
        const input = screen.getByLabelText("File") as HTMLInputElement;
        await userEvent.upload(input, file);
        expect(input.files?.[0]).toBe(file);
        const original = fetchMock.getMockImplementation()!;
        let lost = true;
        fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
            if (url.endsWith("/documents")) {
                intake = { ...intake, documents: [doc] } as unknown as PortalCase;
                if (failure === "upload" && lost) { lost = false; throw new Error("lost upload response"); }
            }
            if (url.endsWith("/cases/case-1") && failure === "refresh" && lost) {
                lost = false; throw new Error("lost refresh response");
            }
            return original(url, init);
        });
        fireEvent.submit(screen.getByRole("button", { name: "Upload document" }).closest("form")!);
        expect(await screen.findByRole("alert")).toHaveTextContent("Check your connection");
        expect(input.files?.[0]).toBe(file);
        expect(screen.getByLabelText("Document type")).toHaveValue("w2");
        fireEvent.submit(screen.getByRole("button", { name: "Upload document" }).closest("form")!);
        await screen.findByText("Document uploaded.");
        expect(requested("/documents")).toHaveLength(2);
        expect(screen.getAllByRole("link", { name: "fixture.pdf" })).toHaveLength(1);
    });
    it.each(["client", "preparer"] as const)("renders submitted %s cases as read-only with same-origin downloads", async role => {
        intake = { ...intake, status: "submitted", role, documents: [doc] } as unknown as PortalCase;
        render(<Cases onExpired={vi.fn()} />);
        await openIntake();
        expect(screen.getByText(details.email)).toBeVisible();
        expect(screen.getByText("Synthetic note")).toBeVisible();
        expect(screen.getByRole("link", { name: "fixture.pdf" })).toHaveAttribute("href", "/client-intake/api/cases/case-1/documents/file-1");
        expect(screen.getByRole("link", { name: "fixture.pdf" })).toHaveAttribute("download");
        expect(screen.queryByRole("button", { name: /Remove|Submit intake|Save details/ })).not.toBeInTheDocument();
    });
    it.each(["client", "preparer"] as const)("keeps a filed document listed without a download or status message for the %s", async role => {
        intake = { ...intake, status: "submitted", role, documents: [{ ...doc, stored: false }] } as unknown as PortalCase;
        render(<Cases onExpired={vi.fn()} />);
        await openIntake();
        expect(screen.getByText("fixture.pdf")).toBeVisible();
        expect(screen.queryByRole("link", { name: "fixture.pdf" })).not.toBeInTheDocument();
        expect(screen.queryByText(/filed|archived|transferred/i)).not.toBeInTheDocument();
    });
    it("removes a document, refreshes server state and preserves the intake selection", async () => {
        intake = { ...intake, documents: [doc] } as unknown as PortalCase;
        render(<Cases onExpired={vi.fn()} />);
        await openIntake();
        const original = fetchMock.getMockImplementation()!;
        fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
            if (init?.method === "DELETE") intake = { ...intake, documents: [] };
            return original(url, init);
        });
        await userEvent.click(screen.getByRole("button", { name: "Remove fixture.pdf" }));
        await screen.findByText("Document removed.");
        expect(requested("/documents/file-1")[0][1]).toMatchObject({ method: "DELETE", cache: "no-store" });
        expect(screen.queryByRole("link", { name: "fixture.pdf" })).not.toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Tax year 2026" })).toBeVisible();
    });
    it("enforces the document limit and rejects an empty file without sending it", async () => {
        intake = { ...intake, documents: Array.from({ length: 12 }, (_, i) => ({ ...doc, id: `file-${i}` })) } as unknown as PortalCase;
        const { unmount } = render(<Cases onExpired={vi.fn()} />);
        await openIntake();
        expect(screen.getByText(/has reached its 12-document limit/)).toBeVisible();
        expect(screen.queryByLabelText("File")).not.toBeInTheDocument();
        unmount();
        intake = { ...intake, documents: [] };
        render(<Cases onExpired={vi.fn()} />);
        await openIntake();
        fireEvent.submit(screen.getByRole("button", { name: "Upload document" }).closest("form")!);
        expect(screen.getByRole("alert")).toHaveTextContent("Choose a non-empty file");
        expect(requested("/documents")).toHaveLength(0);
    });
    it("aborts pending list reads on unmount without expiring a new session", async () => {
        let signal!: AbortSignal;
        fetchMock.mockImplementationOnce((_url, init) => { signal = init.signal; return new Promise(() => {}); });
        const expired = vi.fn();
        const { unmount } = render(<Cases onExpired={expired} />);
        unmount();
        expect(signal.aborted).toBe(true);
        expect(expired).not.toHaveBeenCalled();
    });
});
