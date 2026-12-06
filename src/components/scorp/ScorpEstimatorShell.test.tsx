import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScorpEstimatorShell } from "./ScorpEstimatorShell";
const mocks = vi.hoisted(() => ({ fetch: vi.fn(), allowed: false, params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => mocks.params }));
vi.mock("@/lib/analytics/privacy", () => ({ canUseOptionalTracking: () => mocks.allowed }));
vi.mock("framer-motion", () => ({
    motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));
const result = { scorp_fit_level: "STRONG_CANDIDATE", scorp_estimated_savings: "$4,000–$8,000", lead_captured: true };
beforeEach(() => {
    mocks.fetch.mockReset().mockImplementation(async () => Response.json(result));
    mocks.params = new URLSearchParams("utm_source=fixture&utm_campaign=local");
    mocks.allowed = false;
    vi.stubGlobal("fetch", mocks.fetch);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    document.documentElement.lang = "en";
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
async function ready() {
    for (const [label, value] of [
        ["Full Name", "Synthetic Client"], ["Email Address", "fixture@example.test"],
        ["Phone Number", "(555) 123-4567"], ["Business Name", "Fixture Business"],
    ]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    await screen.findByRole("button", { name: "Get Your Estimate" });
}
describe("S-Corp estimator integrated steps", () => {
    it("validates core contact fields and retains them on back navigation", async () => {
        render(<ScorpEstimatorShell />);
        expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
        await userEvent.click(screen.getByRole("button", { name: "Continue" }));
        for (const label of ["Full Name", "Email Address", "Phone Number", "Business Name"]) {
            expect(screen.getByLabelText(label)).toHaveAttribute("aria-invalid", "true");
        }
        await ready();
        await userEvent.click(screen.getByRole("button", { name: "Back" }));
        await userEvent.click(screen.getByRole("button", { name: "Back" }));
        expect(screen.getByLabelText("Full Name")).toHaveValue("Synthetic Client");
        expect(mocks.fetch).not.toHaveBeenCalled();
    });
    it.each([
        ["LOW_FIT", "Review Recommended", false],
        ["POSSIBLE_FIT", "Potential Fit", true],
        ["STRONG_CANDIDATE", "Strong Candidate", true],
        ["HIGH_INTENT_SCORP", "High-Value Opportunity", true],
    ])("renders %s and distinguishes estimate from contact capture", async (fit, label, captured) => {
        mocks.fetch.mockImplementation(async () => Response.json({ ...result, scorp_fit_level: fit, lead_captured: captured }));
        document.documentElement.lang = "es";
        render(<ScorpEstimatorShell />);
        await ready();
        await userEvent.click(screen.getByRole("button", { name: "Get Your Estimate" }));
        expect(await screen.findByText(label)).toBeVisible();
        expect(screen.getByText(/directional estimate only/)).toBeVisible();
        expect(Boolean(screen.queryByText(/contact details were not received/))).toBe(!captured);
        const payload = JSON.parse(mocks.fetch.mock.calls[0][1].body);
        expect(payload).toMatchObject({ phone: "5551234567", locale: "es", utm_source: "fixture", utm_campaign: "local" });
        expect(console.log).not.toHaveBeenCalled();
    });
    it.each(["http", "network", "unknown"])("allows a stable-identity retry after %s failure", async kind => {
        if (kind === "http") mocks.fetch.mockResolvedValueOnce(Response.json({ message: "Try again" }, { status: 503 }));
        else mocks.fetch.mockRejectedValueOnce(kind === "network" ? new Error("Offline") : "Disconnected");
        render(<ScorpEstimatorShell />);
        await ready();
        await userEvent.click(screen.getByRole("button", { name: "Get Your Estimate" }));
        expect(await screen.findByRole("alert")).toHaveTextContent(kind === "http" ? "Try again" : kind === "network" ? "Offline" : "unexpected error");
        await userEvent.click(screen.getByRole("button", { name: "Get Your Estimate" }));
        await screen.findByText("Strong Candidate");
        const bodies = mocks.fetch.mock.calls.map(([, init]) => JSON.parse(init.body));
        expect(bodies[1].submission_id).toBe(bodies[0].submission_id);
    });
    it("disables navigation during delivery and emits only consented phase events", async () => {
        mocks.allowed = true;
        const dataLayer: Record<string, unknown>[] = [];
        vi.stubGlobal("dataLayer", dataLayer);
        let finish!: (value: Response) => void;
        mocks.fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
        render(<ScorpEstimatorShell />);
        await ready();
        await userEvent.click(screen.getByRole("button", { name: "Get Your Estimate" }));
        expect(screen.getByRole("button", { name: "Calculating..." })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
        await act(async () => finish(Response.json(result)));
        await waitFor(() => expect(dataLayer.map(item => item.event)).toEqual([
            "estimator_step_completed", "estimator_step_completed", "estimator_submission_started", "estimator_submitted",
        ]));
    });
});
