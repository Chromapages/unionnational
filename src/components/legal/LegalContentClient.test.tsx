import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LegalContentClient } from "./LegalContentClient";
import type { SanityBlock } from "@/types/sanity";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("next-sanity", async () => ({ PortableText: (await import("@portabletext/react")).PortableText }));
vi.mock("react-scroll", () => ({ Link: ({ children, to, onSetActive, className }: { children: ReactNode; to: string; onSetActive: () => void; className: string }) =>
    <a href={`#${to}`} onClick={event => { event.preventDefault(); onSetActive(); }} className={className}>{children}</a> }));
afterEach(cleanup);
function block(text: string, style = "normal", extra = {}): SanityBlock {
    return { _type: "block", _key: `${style}-${text}`, style, children: [{ _type: "span", _key: "text", text, marks: [] }], markDefs: [], ...extra };
}
describe("legal content navigation and safe rendering", () => {
    it("builds matching keyboard-targetable headings and desktop navigation", () => {
        render(<LegalContentClient title="Policy" body={[
            block("Your Rights!", "h1"), block("Data & Privacy", "h2"), block("Contact us", "h3"), block("Details", "h4"),
            block("Ordinary paragraph"), block("Plain Language: We keep it simple."),
            block("Bullet", "normal", { listItem: "bullet", level: 1 }),
            block("Number", "normal", { listItem: "number", level: 1 }),
        ]} />);
        for (const [name, id] of [["Your Rights!", "your-rights"], ["Data & Privacy", "data-privacy"], ["Contact us", "contact-us"], ["Details", "details"]]) {
            expect(screen.getByRole("heading", { name })).toHaveAttribute("id", id);
            expect(screen.getByRole("heading", { name })).toHaveAttribute("tabindex", "-1");
            expect(screen.getByRole("link", { name })).toHaveAttribute("href", `#${id}`);
        }
        fireEvent.click(screen.getByRole("link", { name: "Contact us" }));
        expect(screen.getByRole("link", { name: "Contact us" })).toHaveClass("text-gold-600");
        expect(screen.getByText("plainLanguage")).toBeVisible();
        expect(screen.getByText("We keep it simple.")).toBeVisible();
        expect(screen.getByText("Bullet").closest("ul")).toBeTruthy();
        expect(screen.getByText("Number").closest("ol")).toBeTruthy();
    });
    it("opens the mobile contents, focuses its first link and closes only on ordinary navigation", async () => {
        render(<LegalContentClient title="Policy" body={[block("Data", "h2"), block("Contact", "h3")]} />);
        await userEvent.click(screen.getByRole("button", { name: "openContents" }));
        const nav = screen.getByRole("navigation", { name: "jump" });
        const link = within(nav).getByRole("link", { name: "Data" });
        expect(link).toHaveFocus();
        fireEvent.click(link, { ctrlKey: true });
        expect(nav).toBeInTheDocument();
        fireEvent.click(link);
        expect(screen.queryByRole("navigation", { name: "jump" })).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "openContents" }));
        await userEvent.keyboard("{Escape}");
        expect(screen.getByRole("button", { name: "openContents" })).toHaveFocus();
    });
    it("handles a policy without headings", async () => {
        render(<LegalContentClient title="Policy" body={[block("Policy text")]} />);
        await userEvent.click(screen.getByRole("button", { name: "openContents" }));
        expect(within(screen.getByRole("navigation", { name: "jump" })).queryByRole("link")).not.toBeInTheDocument();
        await userEvent.keyboard("{Escape}");
        expect(screen.getByText("Policy text")).toBeVisible();
    });
    it.each([["mailto:fixture@example.test", true], ["https://example.test/policy", true], ["javascript:alert(1)", false]])("allows only safe legal references: %s", (href, allowed) => {
        render(<LegalContentClient title="Policy" body={[block("Reference", "normal", {
            children: [{ _type: "span", _key: "linktext", text: "Reference", marks: ["link"] }],
            markDefs: [{ _type: "link", _key: "link", href }],
        })]} />);
        expect(Boolean(screen.queryByRole("link", { name: "Reference" }))).toBe(allowed);
        if (allowed) expect(screen.getByRole("link", { name: "Reference" })).toHaveAttribute("rel", "noopener noreferrer");
        expect(screen.getByText("Reference")).toBeVisible();
    });
});
