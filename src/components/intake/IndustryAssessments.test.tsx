import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConstructionAssessmentForm } from "./ConstructionAssessmentForm";
import { RestaurantProfitLeakAssessment } from "./RestaurantProfitLeakAssessment";
import type { GhlPayload } from "@/lib/ghl/contract";

const mocks = vi.hoisted(() => ({ submit: vi.fn(), push: vi.fn(), locale: "en" }));
vi.mock("@/lib/ghl/submit-lead", () => ({ submitGhlLead: mocks.submit }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("next-intl", () => ({ useLocale: () => mocks.locale }));
vi.mock("framer-motion", () => ({
    motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));

beforeEach(() => {
    mocks.submit.mockReset().mockResolvedValue({ success: true });
    mocks.push.mockReset();
    mocks.locale = "en";
    vi.stubEnv("NEXT_PUBLIC_BOOKING_URL", "");
    vi.spyOn(window, "open").mockImplementation(() => null);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

async function answer(answers: string[]) {
    for (const value of answers) await userEvent.click(await screen.findByRole("button", { name: value }));
    await screen.findByRole("heading", { name: "Secure Results" });
    expect(mocks.submit).not.toHaveBeenCalled();
}
function fillContact(kind: "construction" | "restaurant") {
    const placeholders = kind === "construction"
        ? ["e.g. John", "e.g. Smith", "john@construction.com", "(555) 000-0000", "Smith Builders LLC"]
        : ["e.g. Maria", "e.g. Russo", "maria@bellaitalia.com", "(555) 000-0000", "Bella Italia Ristorante"];
    placeholders.forEach((placeholder, index) => fireEvent.change(screen.getByPlaceholderText(placeholder), {
        target: { value: ["Synthetic", "Client", "fixture@example.test", "5551234567", "Fixture Business"][index] },
    }));
}
const construction = [
    ["No, we don't track job-by-job", "Never / We just check bank balance", "Guesswork / Based on intuition", "Never / Only at tax time"],
    ["Partially / Inconsistent", "Monthly / Quarterly", "Mostly accurate, but we miss things", "Annually / Semi-annually"],
    ["Yes, fully automated", "Weekly / Real-time", "Highly accurate / Data-driven", "Monthly / Proactive"],
];
const restaurant = [
    ["Never", "Guesswork", "Over 35%", "Never", "Never", "Blind", "No"],
    ["Occasionally", "Partial costing", "30–35%", "6–12 months ago", "1–2 weeks", "Reactive", "Partially"],
    ["Weekly", "Full plate costing", "Under 30%", "Within 6 months", "Within days", "Real-time", "Yes, fully"],
];

describe("construction assessment journey", () => {
    it.each([
        ["Under $100K", 0, 0, "High Risk", "IMMEDIATE", false],
        ["$100K-$500K", 1, 40, "Profit Leaks Present", "THIS_QUARTER", false],
        ["$500K-$1M", 1, 45, "Profit Leaks Present", "THIS_QUARTER", true],
        ["$1M-$3M", 0, 20, "High Risk", "IMMEDIATE", true],
        ["$3M-$5M", 2, 80, "Strong Foundation", "PLANNING_ONLY", false],
        ["$5M+", 2, 80, "Strong Foundation", "PLANNING_ONLY", false],
    ] as const)("scores %s and recommends the right next step", async (revenue, band, score, label, urgency, highIntent) => {
        render(<ConstructionAssessmentForm />);
        await answer([revenue, ...construction[band]]);
        fillContact("construction");
        await userEvent.click(screen.getByRole("button", { name: "Unlock Blueprint" }));
        expect(await screen.findByRole("heading", { name: label })).toBeVisible();
        expect(screen.getByText(String(score), { exact: true })).toBeVisible();
        const payload: GhlPayload = mocks.submit.mock.calls[0][0];
        expect(payload).toMatchObject({
            event_type: "CONSTRUCTION_ASSESSMENT_SUBMITTED",
            answers: { job_costing: band === 0 ? "No, we don&apos;t track job-by-job" : construction[band][0] },
            contact: { first_name: "Synthetic", last_name: "Client", email: "fixture@example.test", phone: "5551234567" },
            business: { business_name: "Fixture Business", industry: "CONSTRUCTION" },
            results: { fit_score: score, assessment_label: label },
            intent: { urgency, high_intent: highIntent },
            meta: { locale: "en", source_page: "/construction-profitability-assessment", submission_id: expect.any(String) },
        });
        expect(Boolean(screen.queryByText("High Priority Vulnerability"))).toBe(highIntent);
        await userEvent.click(screen.getByRole("button", { name: "Book Strategy Call Now" }));
        expect(window.open).toHaveBeenCalledWith("/book", "_blank");
        await userEvent.click(screen.getByRole("button", { name: "Buy the Blueprint Book" }));
        expect(mocks.push).toHaveBeenCalledWith("/shop");
        await userEvent.click(screen.getByRole("button", { name: "Schedule Audit" }));
        expect(window.open).toHaveBeenCalledTimes(2);
    });
    it("requires each answer, retains it when going back, and validates contact details before sending", async () => {
        render(<ConstructionAssessmentForm />);
        await userEvent.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByRole("heading", { name: "Revenue Band" })).toBeVisible();
        await userEvent.click(screen.getByRole("button", { name: "$500K-$1M" }));
        await userEvent.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByRole("heading", { name: "Job Costing" })).toBeVisible();
        await userEvent.click(screen.getByRole("button", { name: "Back" }));
        await userEvent.click(screen.getByRole("button", { name: "Continue" }));
        await answer(construction[1]);
        await userEvent.click(screen.getByRole("button", { name: "Unlock Blueprint" }));
        for (const message of ["First name is required", "Last name is required", "Valid business email required", "Valid phone required", "Company name is required"]) {
            expect(await screen.findByText(message)).toBeVisible();
        }
        expect(mocks.submit).not.toHaveBeenCalled();
    });
    it("keeps results private until acknowledged and retries with the same submission identity", async () => {
        mocks.locale = "es";
        let finish!: (result: { success: boolean; message: string }) => void;
        mocks.submit.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
        render(<ConstructionAssessmentForm />);
        for (const value of ["$500K-$1M", "No, no llevamos un registro por obra", "Nunca, solo consultamos el saldo bancario", "Nos guiamos por la intuición", "Solo al declarar impuestos o nunca"]) {
            await userEvent.click(await screen.findByRole("button", { name: value }));
        }
        await screen.findByRole("heading", { name: "Sus resultados" });
        for (const [name, value] of [
            ["Nombre", "Synthetic"], ["Apellido", "Client"], ["Correo de la empresa", "fixture@example.test"],
            ["Teléfono", "5551234567"], ["Nombre de la empresa", "Fixture Business"],
        ]) fireEvent.change(screen.getByLabelText(name), { target: { value } });
        await userEvent.click(screen.getByRole("button", { name: "Ver resultados" }));
        expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
        expect(screen.queryByText("Evaluación completa")).not.toBeInTheDocument();
        await act(async () => finish({ success: false, message: "Temporary delivery failure" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo enviar la evaluación.");
        expect(screen.getByLabelText("Correo de la empresa")).toHaveValue("fixture@example.test");
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        await screen.findByText("Evaluación completa");
        expect(mocks.submit.mock.calls[1][0].answers.job_costing).toBe("No, we don&apos;t track job-by-job");
        expect(mocks.submit).toHaveBeenCalledTimes(2);
        expect(mocks.submit.mock.calls[1][0].meta.submission_id).toBe(mocks.submit.mock.calls[0][0].meta.submission_id);
        expect(mocks.submit.mock.calls[1][0].meta.locale).toBe("es");
    });
});

describe("restaurant assessment journey", () => {
    it.each([
        [0, "Under $100K", 0, "Critical", "IMMEDIATE", false],
        [0, "$1M-$3M", 0, "Critical", "IMMEDIATE", true],
        [1, "$100K-$500K", 14, "Needs Work", "THIS_QUARTER", false],
        [1, "$500K-$1M", 14, "Needs Work", "THIS_QUARTER", true],
        [2, "$5M+", 28, "Strong Foundation", "PLANNING_ONLY", false],
    ] as const)("scores answer band %s for %s", async (band, revenue, score, label, urgency, highIntent) => {
        render(<RestaurantProfitLeakAssessment />);
        await answer(restaurant[band]);
        await userEvent.click(screen.getByRole("button", { name: revenue }));
        fillContact("restaurant");
        await userEvent.click(screen.getByRole("button", { name: "Unlock Your Analysis" }));
        expect(await screen.findByRole("heading", { name: label })).toBeVisible();
        expect(screen.getByText(String(score), { exact: true })).toBeVisible();
        expect(mocks.submit).toHaveBeenCalledWith(expect.objectContaining({
            event_type: "RESTAURANT_PROFIT_LEAK_ASSESSMENT_SUBMITTED",
            results: { fit_score: score, assessment_label: label },
            intent: expect.objectContaining({ urgency, high_intent: highIntent }),
            business: expect.objectContaining({ industry: "HOSPITALITY", revenue_range_label: revenue }),
        }));
        expect(Boolean(screen.queryByText("High Priority Vulnerability"))).toBe(highIntent);
        await userEvent.click(screen.getByRole("button", { name: "Explore CFO Services" }));
        expect(mocks.push).toHaveBeenCalledWith("/fractional-cfo");
        await userEvent.click(screen.getByRole("button", { name: "Book Strategy Call Now" }));
        expect(window.open).toHaveBeenCalledWith("/restaurants/booking", "_blank");
    });
    it("validates missing answers and contact details, and retries delivery without losing them", async () => {
        render(<RestaurantProfitLeakAssessment />);
        await userEvent.click(screen.getByRole("button", { name: "Continue" }));
        expect(screen.getByRole("heading", { name: "Prime Cost Visibility" })).toBeVisible();
        await userEvent.click(screen.getByRole("button", { name: "Weekly" }));
        await userEvent.click(screen.getByRole("button", { name: "Back" }));
        await userEvent.click(screen.getByRole("button", { name: "Continue" }));
        await answer(["Partial costing", "30–35%", "Over 12 months ago", "Monthly", "Reactive", "Partially"]);
        await userEvent.click(screen.getByRole("button", { name: "Unlock Your Analysis" }));
        expect(await screen.findByText("First name is required")).toBeVisible();
        expect(mocks.submit).not.toHaveBeenCalled();
        fillContact("restaurant");
        await userEvent.click(screen.getByRole("button", { name: "$3M-$5M" }));
        mocks.submit.mockResolvedValueOnce({ success: false, message: "Try again shortly" });
        await userEvent.click(screen.getByRole("button", { name: "Unlock Your Analysis" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Try again shortly");
        expect(screen.queryByText("Assessment Finalized")).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Retry Submission" }));
        await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(2));
        expect(await screen.findByRole("heading", { name: "Needs Work" })).toBeVisible();
        expect(mocks.submit.mock.calls[1][0].meta.submission_id).toBe(mocks.submit.mock.calls[0][0].meta.submission_id);
        expect(mocks.submit.mock.calls[1][0].results.fit_score).toBe(14);
    });
});
