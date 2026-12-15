import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProfitabilityAssessmentForm } from "./ProfitabilityAssessmentForm";

const mocks = vi.hoisted(() => ({ submit: vi.fn(), locale: "en" }));
vi.mock("@/lib/ghl/submit-lead", () => ({ submitGhlLead: mocks.submit }));
vi.mock("next-intl", () => ({ useLocale: () => mocks.locale }));
vi.mock("framer-motion", () => ({
    motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));
beforeEach(() => {
    mocks.submit.mockReset().mockResolvedValue({ success: true });
    mocks.locale = "en";
    vi.spyOn(window, "open").mockImplementation(() => null);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function profile(revenue: string, challenge = "Cash Flow") {
    for (const [label, value] of [
        ["Trade Type", "HVAC"], ["Annual Revenue", revenue],
        ["Number of Employees", "5–9"], ["Biggest Challenge", challenge],
    ]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByText("Your Financial Health");
}
async function health(answers: string[]) {
    const questions = [
        "Do you know which jobs make or lose money?", "Do you use 90-day cash flow forecasts?",
        "Are change orders captured and approved before work continues?",
        "Do your estimates use current labor and production data?",
        "Do you ever struggle with payroll despite being busy?",
        "Are subs held accountable to schedule and scope?",
    ];
    for (let i = 0; i < questions.length; i++) {
        await userEvent.click(within(screen.getByText(questions[i]).parentElement!).getByRole("button", { name: answers[i] }));
    }
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByText("Your Info + Results");
}
function contact() {
    for (const [placeholder, value] of [
        ["Jane Doe", "Synthetic Client"], ["Smith Builders LLC", "Fixture Business"],
        ["jane@smithbuilders.com", "fixture@example.test"], ["(555) 123-4567", "5551234567"],
    ]) fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
}

describe("profitability assessment delivery and scoring", () => {
    it.each([
        ["Under $100K", ["No", "No", "No", "Starting", "Yes", "No"], 5, "Low Fit", 3],
        ["$250K–$500K", ["Sometimes", "Sometimes", "Sometimes", "Somewhat", "No", "Usually"], 40, "Nurture", 3],
        ["$500K–$1M", ["Yes", "Yes", "Yes", "Yes", "No", "Yes"], 66, "Good Fit", 0],
        ["$1M–$3M", ["Yes", "Yes", "Yes", "Yes", "No", "Yes"], 71, "Good Fit", 0],
        ["$3M–$5M", ["Yes", "Yes", "Usually", "Using old data", "Yes", "Sometimes"], 50, "Good Fit", 3],
        ["$5M+", ["Yes", "Sometimes", "Yes", "Somewhat", "Yes", "Usually"], 51, "Good Fit", 3],
    ] as const)("scores %s and ranks the highest-priority leaks", async (revenue, answers, score, label, leaks) => {
        render(<ProfitabilityAssessmentForm />);
        await profile(revenue);
        await health([...answers]);
        contact();
        await userEvent.click(screen.getByRole("button", { name: "See My Results" }));
        expect(await screen.findByText("Assessment Complete")).toBeVisible();
        expect(screen.getByText(String(score), { exact: true })).toBeVisible();
        expect(screen.getByText(label)).toBeVisible();
        expect(screen.queryAllByRole("heading", { level: 4 })).toHaveLength(leaks);
        expect(mocks.submit).toHaveBeenCalledWith(expect.objectContaining({
            event_type: "CONSTRUCTION_ASSESSMENT_SUBMITTED",
            contact: expect.objectContaining({ first_name: "Synthetic Client", email: "fixture@example.test" }),
            business: expect.objectContaining({ business_name: "Fixture Business", industry: "CONSTRUCTION", revenue_range_label: revenue }),
            results: { fit_score: score, assessment_label: label },
            intent: expect.objectContaining({ high_intent: false }),
            meta: expect.objectContaining({ locale: "en", submission_id: expect.any(String) }),
        }));
        if (score === 5) expect(screen.getAllByRole("heading", { level: 4 }).map(h => h.textContent)).toEqual([
            "Job Costing", "Cash Flow Forecasting", "Estimating Accuracy",
        ]);
        await userEvent.click(screen.getByRole("button", { name: "Book Your Strategy Call" }));
        expect(window.open).toHaveBeenCalledWith("/book", "_blank");
    });
    it("blocks incomplete stages and retains answers on back navigation", async () => {
        render(<ProfitabilityAssessmentForm />);
        await userEvent.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByLabelText("Trade Type")).toHaveAttribute("aria-invalid", "true");
        expect(mocks.submit).not.toHaveBeenCalled();
        await profile("$100K–$250K", "Job Costing");
        await userEvent.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByText("Your Financial Health")).toBeVisible();
        await userEvent.click(screen.getByRole("button", { name: "Back" }));
        expect(screen.getByLabelText("Annual Revenue")).toHaveValue("$100K–$250K");
        await userEvent.click(screen.getByRole("button", { name: "Continue" }));
        await health(["No", "No", "No", "Starting", "Yes", "No"]);
        await userEvent.click(screen.getByRole("button", { name: "See My Results" }));
        expect(screen.getByText("Your Info + Results")).toBeVisible();
        expect(mocks.submit).not.toHaveBeenCalled();
        contact();
        fireEvent.change(screen.getByPlaceholderText("(555) 123-4567"), { target: { value: "123" } });
        expect(await screen.findByText("Please enter a valid phone number (10+ digits)")).toBeVisible();
        await userEvent.click(screen.getByRole("button", { name: "See My Results" }));
        expect(mocks.submit).not.toHaveBeenCalled();
    });
    it("waits for delivery acknowledgment and retries with stable identity and retained details", async () => {
        mocks.locale = "es";
        let finish!: (result: { success: boolean; message: string }) => void;
        mocks.submit.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
        render(<ProfitabilityAssessmentForm />);
        for (const [name, value] of [
            ["Especialidad", "HVAC"], ["Ingresos anuales", "Under $100K"],
            ["Número de empleados", "5–9"], ["Principal reto", "Job Costing"],
        ]) fireEvent.change(screen.getByLabelText(name), { target: { value } });
        await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
        await screen.findByText("Salud financiera");
        const questions = [
            /¿Sabe qué obras/, /¿Proyecta su flujo/, /¿Se registran y aprueban/,
            /¿Usa datos actuales/, /¿Le cuesta cubrir/, /¿Exige a los subcontratistas/,
        ];
        const answers = ["No", "No", "No", "Estoy empezando", "Sí", "No"];
        for (const [index, question] of questions.entries()) {
            await userEvent.click(within(screen.getByText(question).parentElement!).getByRole("button", { name: answers[index] }));
        }
        await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
        await screen.findByText("Datos y resultados");
        contact();
        await userEvent.click(screen.getByRole("button", { name: "Ver resultados" }));
        expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
        expect(screen.queryByText("Evaluación completa")).not.toBeInTheDocument();
        await act(async () => finish({ success: false, message: "Please retry" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo enviar la evaluación.");
        expect(screen.getByPlaceholderText("jane@smithbuilders.com")).toHaveValue("fixture@example.test");
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        await screen.findByText("Evaluación completa");
        expect(mocks.submit.mock.calls[1][0].answers.estimating_current_data).toBe("Starting");
        expect(mocks.submit.mock.calls[1][0].meta.submission_id).toBe(mocks.submit.mock.calls[0][0].meta.submission_id);
        expect(mocks.submit.mock.calls[1][0]).toMatchObject({ meta: { locale: "es" }, results: { fit_score: 0 } });
    });
});
