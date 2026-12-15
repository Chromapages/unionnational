import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { RestaurantProfitLeakAssessment } from "./RestaurantProfitLeakAssessment";
import { submitGhlLead } from "@/lib/ghl/submit-lead";

vi.mock("next-intl", () => ({ useLocale: () => "es" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/ghl/submit-lead", () => ({ submitGhlLead: vi.fn() }));
vi.mock("framer-motion", () => ({
    motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));

afterEach(cleanup);

it("localizes restaurant assessment, retries and results without translating CRM codes", async () => {
    const user = userEvent.setup();
    vi.mocked(submitGhlLead)
        .mockResolvedValueOnce({ success: false, message: "Temporary failure" })
        .mockResolvedValueOnce({ success: true });
    render(<RestaurantProfitLeakAssessment />);
    for (const name of ["Cada semana", "Calculo el costo completo de cada plato", "Menos del 30 %",
        "En los últimos 6 meses", "En pocos días", "Tengo datos en tiempo real", "Sí, en su totalidad", "Menos de $100,000"]) {
        await user.click(await screen.findByRole("button", { name }));
    }
    for (const [label, value] of [
        ["Nombre", "Prueba"], ["Apellido", "Ejemplo"], ["Correo de la empresa", "fixture@example.test"],
        ["Teléfono directo", "2025550100"], ["Nombre del restaurante", "Restaurante de prueba"],
    ]) {
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    await user.click(screen.getByRole("button", { name: "Ver mi análisis" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos enviar la evaluación");
    await user.click(screen.getByRole("button", { name: "Volver a intentar" }));
    expect(await screen.findByRole("heading", { name: "Base sólida" })).toBeVisible();
    const attempts = vi.mocked(submitGhlLead).mock.calls;
    expect(attempts).toHaveLength(2);
    expect(attempts[1][0]).toMatchObject({
        meta: { locale: "es", submission_id: attempts[0][0].meta.submission_id },
        business: { revenue_range_label: "Under $100K" },
        answers: { prime_cost: "Weekly", tax_compliance: "Yes, fully" },
        results: { assessment_label: "Strong Foundation", fit_score: 28 },
    });
});
