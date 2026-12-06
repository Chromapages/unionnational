import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ServiceFAQ } from "./ServiceFAQ";

describe("service FAQ keyboard access", () => {
    it("moves focus with Arrow and Home/End and switches the named answer with Enter or Space", async () => {
        const user = userEvent.setup();
        render(<ServiceFAQ items={[
            { question: "First test question", answer: "First fixture answer" },
            { question: "Second test question", answer: "Second fixture answer" },
        ]} />);
        const first = screen.getByRole("button", { name: "First test question" });
        const second = screen.getByRole("button", { name: "Second test question" });
        expect(screen.getByRole("region", { name: "First test question" })).toBeVisible();
        expect(screen.queryByRole("region", { name: "Second test question" })).not.toBeInTheDocument();

        await user.tab();
        expect(first).toHaveFocus();
        await user.keyboard("{Enter}");
        expect(first).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByRole("region", { name: "First test question" })).not.toBeInTheDocument();
        await user.keyboard("{ArrowDown}");
        expect(second).toHaveFocus();
        await user.keyboard("{Home}");
        expect(first).toHaveFocus();
        await user.keyboard("{End}");
        expect(second).toHaveFocus();
        await user.keyboard(" ");
        expect(second).toHaveAttribute("aria-expanded", "true");
        const secondPanel = screen.getByRole("region", { name: "Second test question" });
        expect(secondPanel).toBeVisible();
        expect(second).toHaveAttribute("aria-controls", secondPanel.id);
    });
});
