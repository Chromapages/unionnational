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
async function fillSpanish(preference: string) {
    async function advance(name: string) {
        fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
        await screen.findByRole("heading", { name });
    }
    for (const [label, value] of [
        ["Nombre", "María"], ["Apellido", "López"], ["Nombre legal de la empresa", "Ejemplo LLC"],
        ["Correo electrónico de trabajo", "fixture@example.test"], ["Teléfono", "5551234567"],
    ]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await advance("Su negocio");
    await userEvent.selectOptions(screen.getByLabelText("Sector principal"), "Construcción");
    fireEvent.change(screen.getByLabelText("Estado donde opera"), { target: { value: "Utah" } });
    for (const label of ["Servicios", "$1M-$3M"]) fireEvent.click(screen.getByText(label));
    await advance("Situación financiera");
    for (const label of ["S-Corp", "Tengo un contador", "No lo sé"]) fireEvent.click(screen.getByText(label));
    await advance("Sus prioridades");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Flujo de efectivo" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Dirección financiera a tiempo parcial/ }));
    await advance("Próximos pasos");
    for (const label of ["Este mes", "Sí, quiero invertir en asesoría", preference]) fireEvent.click(screen.getByText(label));
    await userEvent.click(screen.getByRole("button", { name: "Enviar evaluación" }));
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
    it.each(["Recibir un resumen por correo electrónico", "Esperar una llamada"])("confirms %s in Spanish without booking", async preference => {
        mocks.locale = "es";
        render(<StrategyIntakeForm />);
        fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
        expect(await screen.findByText("Escriba un correo electrónico válido.")).toBeVisible();
        expect(screen.getByLabelText("Nombre")).toHaveAccessibleDescription(/Escriba su nombre/);
        await fillSpanish(preference);
        expect(await screen.findByRole("heading", { name: "Evaluación recibida" })).toBeVisible();
        expect(screen.getByText(/Aún no ha reservado una cita/)).toBeVisible();
        expect(mocks.submit).toHaveBeenCalledWith(expect.objectContaining({
            business: expect.objectContaining({ industry: "CONSTRUCTION", business_type: "Service-Based" }),
            intent: expect.objectContaining({ services_of_interest: ["Fractional CFO Strategy"], pain_points: ["Flujo de efectivo"] }),
            answers: expect.objectContaining({ has_accountant: "Yes, I have an accountant", books_status: "I don&apos;t know" }),
            meta: expect.objectContaining({ locale: "es", source_page: "/intake" }),
        }));
        expect(mocks.push).not.toHaveBeenCalled();
        fireEvent.click(screen.getByText("Volver al inicio"));
        expect(mocks.push).toHaveBeenCalledWith("/es");
    });
    it("navigates to the localized booking page only after acknowledged delivery and keeps retry identity", async () => {
        mocks.locale = "es";
        let finish!: (result: { success: boolean; message: string }) => void;
        mocks.submit.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
        render(<StrategyIntakeForm />);
        await fillSpanish("Reservar una llamada");
        expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
        expect(mocks.push).not.toHaveBeenCalled();
        await act(async () => finish({ success: false, message: "Delivery unavailable" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos enviar la evaluación");
        await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/es/book"));
        expect(mocks.submit.mock.calls[1][0].meta.submission_id).toBe(mocks.submit.mock.calls[0][0].meta.submission_id);
        expect(mocks.submit.mock.calls[1][0].meta.locale).toBe("es");
    });
});
