import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TestimonialCard } from "@/components/home/TestimonialCard";
import { TeamGrid } from "@/components/team/TeamGrid";
import messages from "@/messages/es.json";
import type { TeamMember } from "@/types/sanity";
import { TooltipProvider } from "./Tooltip";

const member: TeamMember = {
    _id: "fixture-member",
    _type: "teamMember",
    _createdAt: "2026-01-01T00:00:00Z",
    _updatedAt: "2026-01-01T00:00:00Z",
    _rev: "fixture",
    name: "Ana Prueba",
    slug: { current: "ana-prueba" },
    role: "Contabilidad",
    description: "Biografía de prueba.",
    linkedinUrl: "https://example.test/linkedin",
    image: { _type: "image", asset: { _type: "reference", _ref: "image-abc123-400x600-jpg" } },
};

describe("site dialog consumers", () => {
    beforeEach(() => { vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }); });
    afterEach(() => { vi.unstubAllGlobals(); });

    it("returns focus to the Spanish profile opener when clearing the selected member unmounts the dialog", async () => {
        const user = userEvent.setup();
        render(<NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
            <TooltipProvider><TeamGrid officeEmail="hello@example.test" members={[member]} title="Nuestro equipo" subtitle="Conozca al equipo" /></TooltipProvider>
        </NextIntlClientProvider>);
        const opener = screen.getByRole("button", { name: /perfil.*Ana/i });
        await user.click(opener);
        const dialog = screen.getByRole("dialog", { name: "Ana Prueba" });
        expect(within(dialog).getByText(member.description!)).toBeVisible();
        const close = within(dialog).getByRole("button", { name: "Cerrar perfil" });
        expect(close).toHaveFocus();
        await user.tab();
        const profile = within(dialog).getByRole("link", { name: "Perfil de LinkedIn" });
        expect(profile).toHaveFocus();
        expect(await screen.findByRole("tooltip")).toHaveTextContent("Perfil de LinkedIn");
        await user.tab();
        const contact = within(dialog).getByRole("link", { name: "Contacto" });
        expect(contact).toHaveFocus();
        expect(await screen.findByRole("tooltip")).toHaveTextContent("Contacto");
        await user.keyboard("{Escape}");
        expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
        expect(dialog).toBeVisible();
        expect(contact).toHaveFocus();
        close.focus();
        await user.keyboard("{Enter}");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        await waitFor(() => expect(opener).toHaveFocus());
    });

    it("opens the full testimonial with its author's name and restores focus on Escape", async () => {
        const user = userEvent.setup();
        const quote = "This is a synthetic experience. ".repeat(8) + "Here is the end of the full quote.";
        render(<TestimonialCard index={0} testimonial={{ _id: "fixture-testimonial", clientName: "Example Client", rating: 5, quote }} />);
        const opener = screen.getByRole("button", { name: "Read More" });
        expect(screen.queryByText(/end of the full quote/)).not.toBeInTheDocument();
        await user.click(opener);
        const dialog = screen.getByRole("dialog", { name: "Example Client" });
        expect(within(dialog).getByText(/end of the full quote/)).toBeVisible();
        await user.keyboard("{Escape}");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        await waitFor(() => expect(opener).toHaveFocus());
    });
});
