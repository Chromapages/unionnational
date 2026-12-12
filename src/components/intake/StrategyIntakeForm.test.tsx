import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StrategyIntakeForm } from "./StrategyIntakeForm";

const mocks = vi.hoisted(() => ({ submit: vi.fn(), push: vi.fn(), locale: "en" }));
vi.mock("@/lib/ghl/submit-lead", () => ({ submitGhlLead: mocks.submit }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("next-intl", () => ({ useLocale: () => mocks.locale }));
vi.mock("framer-motion", () => ({
    motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));
beforeEach(() => { mocks.submit.mockReset().mockResolvedValue({ success: true }); mocks.push.mockReset(); mocks.locale = "en"; });
afterEach(cleanup);
async function next(heading: string) {
    await userEvent.click(screen.getByRole("button", { name: "Continue Path" }));
    await screen.findByRole("heading", { name: heading });
}
async function fill(nextStep: string) {
    for (const [placeholder, value] of [
        ["e.g. Michael", "Synthetic"], ["e.g. Ross", "Client"], ["Union National Ventures LLC", "Fixture Business"],
        ["michael@domain.com", "fixture@example.test"], ["(555) 000-0000", "5551234567"],
    ]) fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
    await next("Operating Scale");
    fireEvent.change(screen.getByLabelText("Primary Industry"), { target: { value: "Construction" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Florida"), { target: { value: "Florida" } });
    const model = screen.getByRole("button", { name: "Service-Based", pressed: false });
    model.focus();
    await userEvent.keyboard("{Enter}");
    expect(model).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByText("$1M-$3M"));
    await next("Financial Health");
    for (const choice of ["S-Corp", "Yes, I have an accountant"]) fireEvent.click(screen.getByText(choice));
    const books = screen.getByRole("button", { name: "I don't know" });
    books.focus();
    await userEvent.keyboard(" ");
    expect(books).toHaveAttribute("aria-pressed", "true");
    await next("Strategic Priorities");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Forecasting cash flow" } });
    await userEvent.click(screen.getByRole("checkbox", { name: /Fractional CFO Strategy/ }));
    await next("Deployment Urgency");
    expect(screen.getByRole("button", { name: "Submit Assessment" })).toBeDisabled();
    for (const choice of ["Immediate (This month)", "Yes, ready to invest in strategy", nextStep]) fireEvent.click(screen.getByText(choice));
}
describe("strategy intake", () => {
    it.each(["Receive Email Summary", "Wait for callback"])("acknowledges %s without claiming an appointment", async preference => {
        render(<StrategyIntakeForm />);
        await fill(preference);
        await userEvent.click(screen.getByRole("button", { name: "Submit Assessment" }));
        expect(await screen.findByRole("heading", { name: "Assessment Received" })).toBeVisible();
        expect(screen.getByText(/No appointment has been scheduled yet/)).toBeVisible();
        expect(mocks.submit).toHaveBeenCalledWith(expect.objectContaining({
            event_type: "GENERAL_INQUIRY_SUBMITTED",
            contact: { first_name: "Synthetic", last_name: "Client", email: "fixture@example.test", phone: "5551234567" },
            business: expect.objectContaining({ business_name: "Fixture Business", industry: "CONSTRUCTION", entity_type: "S_CORP" }),
            intent: expect.objectContaining({ pain_points: ["Forecasting cash flow"], services_of_interest: ["Fractional CFO Strategy"] }),
            answers: expect.objectContaining({ interested_in_scorp: false, books_status: "I don&apos;t know" }),
        }));
        expect(mocks.push).not.toHaveBeenCalled();
        await userEvent.click(screen.getByRole("button", { name: "Schedule Strategy Call Now" }));
        expect(mocks.push).toHaveBeenLastCalledWith("/en/book");
        await userEvent.click(screen.getByRole("button", { name: "Return to Homepage" }));
        expect(mocks.push).toHaveBeenLastCalledWith("/en");
    });
    it("requires valid core details and preserves drafts after going back", async () => {
        render(<StrategyIntakeForm />);
        await next("Core Profile");
        expect(await screen.findByText("First name is required")).toBeVisible();
        expect(screen.getByText("Last name is required")).toBeVisible();
        expect(screen.getByText("Valid email required")).toBeVisible();
        expect(screen.getByText("Valid phone required")).toBeVisible();
        expect(screen.getByText("Company name is required")).toBeVisible();
        await fill("Receive Email Summary");
        await userEvent.click(screen.getByRole("button", { name: "Roll Back Step" }));
        expect(screen.getByRole("textbox")).toHaveValue("Forecasting cash flow");
        expect(screen.getByRole("checkbox", { name: /Fractional CFO Strategy/ })).toBeChecked();
        await userEvent.click(screen.getByRole("checkbox", { name: /Fractional CFO Strategy/ }));
        await next("Strategic Priorities");
        expect(mocks.submit).not.toHaveBeenCalled();
    });
    it("navigates to the localized booking page only after acknowledged delivery and keeps retry identity", async () => {
        mocks.locale = "es";
        let finish!: (result: { success: boolean; message: string }) => void;
        mocks.submit.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
        render(<StrategyIntakeForm />);
        await fill("Book Strategy Call Now");
        await userEvent.click(screen.getByRole("button", { name: "Submit Assessment" }));
        expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
        expect(mocks.push).not.toHaveBeenCalled();
        await act(async () => finish({ success: false, message: "Delivery unavailable" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Delivery unavailable");
        await userEvent.click(screen.getByRole("button", { name: "Retry Submission" }));
        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/es/book"));
        expect(mocks.submit.mock.calls[1][0].meta.submission_id).toBe(mocks.submit.mock.calls[0][0].meta.submission_id);
        expect(mocks.submit.mock.calls[1][0].meta.locale).toBe("es");
    });
});
