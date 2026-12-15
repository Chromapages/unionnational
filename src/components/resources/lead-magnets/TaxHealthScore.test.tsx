import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TaxHealthScore } from "./TaxHealthScore";
const mocks = vi.hoisted(() => ({ fetch: vi.fn(), locale: "en" }));
vi.mock("next-intl", () => ({ useLocale: () => mocks.locale }));
vi.mock("framer-motion", () => ({
    motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));
beforeEach(() => {
    mocks.locale = "en";
    mocks.fetch.mockReset().mockImplementation(async () => Response.json({ success: true }));
    vi.stubGlobal("fetch", mocks.fetch);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const low = ["Under $50,000", "Sole Proprietorship", "No, I file when due", "Never", "I don't know what I can deduct"];
async function answer(values: string[]) {
    for (let i = 0; i < values.length; i++) {
        await userEvent.click(screen.getByRole("button", { name: values[i] }));
        await userEvent.click(screen.getByRole("button", { name: i === 4 ? "See Results" : "Next" }));
    }
}
function contact() {
    fireEvent.change(screen.getByPlaceholderText("John"), { target: { value: "Synthetic Client" } });
    fireEvent.change(screen.getByPlaceholderText("john@business.com"), { target: { value: "fixture@example.test" } });
}
describe("tax health survey", () => {
    it("shows Spanish choices but sends the same option codes and score", async () => {
        mocks.locale = "es";
        render(<TaxHealthScore />);
        const choices = ["Menos de $50,000", "Empresa individual", "No, solo declaro cuando vence el plazo", "Nunca", "No sé qué puedo deducir"];
        for (const [index, choice] of choices.entries()) {
            await userEvent.click(screen.getByRole("button", { name: choice }));
            await userEvent.click(screen.getByRole("button", { name: index === 4 ? "Continuar" : "Siguiente" }));
        }
        contact();
        await userEvent.click(screen.getByRole("button", { name: "Ver resultados" }));
        expect(await screen.findByText("Situación crítica")).toBeVisible();
        const body = JSON.parse(mocks.fetch.mock.calls[0][1].body);
        expect(body).toMatchObject({ locale: "es", score: 20 });
        expect(body.answers.map((a: { answer: string }) => a.answer)).toEqual(["under50k", "sole-prop", "no", "never", "no"]);
        expect(screen.getByRole("link", { name: "Comentar mis resultados" })).toHaveAttribute("href", "/es/contact");
    });

    it.each([
        [low, 20, "Critical"],
        [["$50,000 - $150,000", "LLC (Single Member)", "I think about taxes occasionally", "At tax time only", "I take the standard deductions"], 40, "Needs Work"],
        [["$150,000 - $500,000", "LLC (Multi-Member)", "Yes, I review quarterly", "Quarterly", "I take the standard deductions"], 64, "Good"],
        [["Over $1M", "C-Corp", "Yes, I have a proactive tax strategy", "Monthly", "Yes, I capture every legitimate deduction"], 100, "Excellent"],
    ] as const)("scores the selected responses at %s", async (answers, score, label) => {
        render(<TaxHealthScore />);
        expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
        await answer([...answers]);
        expect(mocks.fetch).not.toHaveBeenCalled();
        contact();
        await userEvent.click(screen.getByRole("button", { name: "View Results" }));
        expect(await screen.findByRole("heading", { name: "Assessment Complete!" })).toBeVisible();
        expect(screen.getByText(`${score}%`)).toBeVisible();
        expect(screen.getByText(label)).toBeVisible();
        expect(screen.getByText(/Email delivery has not been confirmed/)).toBeVisible();
        const payload = JSON.parse(mocks.fetch.mock.calls[0][1].body);
        expect(payload).toMatchObject({ firstName: "Synthetic", lastName: "Client", score, locale: "en", email: "fixture@example.test" });
        expect(payload.answers).toHaveLength(5);
        expect(screen.getByRole("link", { name: "Discuss Your Results" })).toHaveAttribute("href", "/contact");
    });
    it("retains answers on back navigation and allows dismissing capture without sending", async () => {
        render(<TaxHealthScore />);
        await userEvent.click(screen.getByRole("button", { name: low[0] }));
        await userEvent.click(screen.getByRole("button", { name: "Next" }));
        await userEvent.click(screen.getByRole("button", { name: "Previous" }));
        expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
        await answer(low);
        await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));
        expect(screen.queryByRole("heading", { name: "Get Your Results" })).not.toBeInTheDocument();
        expect(mocks.fetch).not.toHaveBeenCalled();
    });
    it.each(["http", "ack", "network", "json"])("retains the draft after a %s failure and retries the same request identity", async failure => {
        if (failure === "network") mocks.fetch.mockRejectedValueOnce(new Error("Offline"));
        else if (failure === "json") mocks.fetch.mockResolvedValueOnce(new Response("invalid JSON"));
        else mocks.fetch.mockResolvedValueOnce(Response.json({ success: false }, { status: failure === "http" ? 503 : 200 }));
        render(<TaxHealthScore />);
        await answer(low);
        contact();
        await userEvent.click(screen.getByRole("button", { name: "View Results" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("They are still here");
        expect(screen.getByPlaceholderText("john@business.com")).toHaveValue("fixture@example.test");
        expect(screen.queryByRole("heading", { name: "Assessment Complete!" })).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Retry Request" }));
        await screen.findByRole("heading", { name: "Assessment Complete!" });
        const bodies = mocks.fetch.mock.calls.map(([, init]) => JSON.parse(init.body));
        expect(bodies[1].submission_id).toBe(bodies[0].submission_id);
    });
    it("sends only once while a request is pending", async () => {
        let finish!: (value: Response) => void;
        mocks.fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
        render(<TaxHealthScore />);
        await answer(low);
        contact();
        const form = screen.getByRole("button", { name: "View Results" }).closest("form")!;
        fireEvent.submit(form);
        fireEvent.submit(form);
        expect(mocks.fetch).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("button", { name: "Sending..." })).toBeDisabled();
        await act(async () => finish(Response.json({ success: true })));
        expect(await screen.findByRole("heading", { name: "Assessment Complete!" })).toBeVisible();
    });
});
