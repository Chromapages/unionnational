import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useLocale } from "next-intl";
import { ConstructionResults } from "./ConstructionResults";
import { RestaurantAssessmentResults } from "./RestaurantAssessmentResults";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next-intl", () => ({ useLocale: vi.fn() }));

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    push.mockClear();
});

for (const locale of ["en", "es"] as const) {
    const es = locale === "es";
    describe(locale + " assessment results", () => {
        it.each([
            [34, "High Risk", /High Risk: Your business/, /Revise cuanto antes los costos de sus obras/],
            [35, "Profit Leaks Present", /Profit Leaks Present: Your/, /Compare sus presupuestos/],
            [60, "Strong Foundation", /Strong Foundation: You have excellent/, /Tiene una buena visión/],
        ] as const)("explains a construction score of %i", (score, label, english, spanish) => {
            vi.mocked(useLocale).mockReturnValue(locale);
            render(<ConstructionResults score={score} label={label} urgency="" highIntent={score < 35} />);
            expect(screen.getByText(es ? spanish : english)).toBeInTheDocument();
            expect(Boolean(screen.queryByText(es ? "Riesgo prioritario" : "High Priority Vulnerability"))).toBe(score < 35);
        });

        it.each([
            [9, "Critical", "Situación crítica", /Critical: Your restaurant/, /Revise cuanto antes los costos de alimentos/],
            [10, "Needs Work", "Necesita mejorar", /Needs Work: Your operations/, /Conviene revisar el costo/],
            [18, "Strong Foundation", "Base sólida", /Strong Foundation: You have strong/, /Sus respuestas indican/],
        ] as const)("explains a restaurant score of %i", (score, label, translated, english, spanish) => {
            render(<RestaurantAssessmentResults locale={locale} score={score} label={label} urgency="" highIntent={score < 10} />);
            expect(screen.getByText(es ? translated : label)).toBeInTheDocument();
            expect(screen.getByText(es ? spanish : english)).toBeInTheDocument();
            expect(Boolean(screen.queryByText(es ? "Prioridad alta" : "High Priority Vulnerability"))).toBe(score < 10);
        });

        it.each([
            { business: "construction", booking: "/book", next: "/shop", action: /Ver el libro|Buy the Blueprint/ },
            { business: "restaurant", booking: "/restaurants/booking", next: "/fractional-cfo", action: /Servicios de dirección|Explore CFO/ },
        ])("keeps $business follow-up actions in the selected language", ({ business, booking, next, action }) => {
            vi.mocked(useLocale).mockReturnValue(locale);
            vi.stubEnv("NEXT_PUBLIC_BOOKING_URL", "");
            const open = vi.spyOn(window, "open").mockReturnValue(null);
            const prefix = es ? "/es" : "";
            const props = { score: 18, label: "Result", highIntent: false, urgency: "" };
            render(business === "construction" ? <ConstructionResults {...props} />
                : <RestaurantAssessmentResults {...props} locale={locale} />);
            for (const name of [/^Book Strategy|^Reservar/, /^Schedule|^Programar/]) {
                fireEvent.click(screen.getByRole("button", { name }));
                expect(open).toHaveBeenLastCalledWith(prefix + booking, "_blank");
            }
            expect(open).toHaveBeenCalledTimes(2);
            fireEvent.click(screen.getByRole("button", { name: action }));
            expect(push).toHaveBeenCalledWith(prefix + next);
        });
    });
}
