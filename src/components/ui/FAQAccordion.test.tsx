import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { FAQAccordion } from "./FAQAccordion";

it("exposes expanded state and hides collapsed answers", () => {
    render(<FAQAccordion items={[{ question: "Question?", answer: "Answer." }]} />);
    const trigger = screen.getByRole("button", { name: "Question?" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: "Question?" })).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("region", { name: "Question?" })).toHaveTextContent("Answer.");
});
