import type { AnchorHTMLAttributes } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContactModal } from "./ContactModal";
vi.mock("@/i18n/navigation", () => ({ Link: ({ onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) =>
    <a {...props} onClick={event => { event.preventDefault(); onClick?.(event); }} /> }));
afterEach(cleanup);
describe("contact modal focus and dismissal", () => {
    it("traps keyboard focus, locks scrolling and restores the opener", () => {
        const close = vi.fn();
        const view = render(<><button>Open</button><ContactModal isOpen={false} onClose={close} phoneNumber="555 123 4567" phoneHref="tel:5551234567" /></>);
        screen.getByRole("button", { name: "Open" }).focus();
        view.rerender(<><button>Open</button><ContactModal isOpen onClose={close} phoneNumber="555 123 4567" phoneHref="tel:5551234567" /></>);
        const dismiss = screen.getByRole("button", { name: "Close modal" });
        expect(dismiss).toHaveFocus();
        expect(document.body.style.overflow).toBe("hidden");
        expect(screen.getByRole("link", { name: /Call us directly/ })).toHaveAttribute("href", "tel:5551234567");
        fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
        expect(screen.getByRole("link", { name: "Location" })).toHaveFocus();
        fireEvent.keyDown(document, { key: "Tab" });
        expect(dismiss).toHaveFocus();
        fireEvent.click(screen.getByRole("heading", { name: "Get in Touch" }));
        expect(close).not.toHaveBeenCalled();
        fireEvent.keyDown(document, { key: "Escape" });
        expect(close).toHaveBeenCalledOnce();
        view.rerender(<><button>Open</button><ContactModal isOpen={false} onClose={close} phoneNumber="" phoneHref="" /></>);
        expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
        expect(document.body.style.overflow).toBe("");
    });
    it("supports backdrop, close and contact destination dismissal", () => {
        const close = vi.fn();
        render(<ContactModal isOpen onClose={close} phoneNumber="Phone" phoneHref="tel:5551234567" />);
        fireEvent.click(screen.getByRole("dialog"));
        fireEvent.click(screen.getByRole("button", { name: "Close modal" }));
        fireEvent.click(screen.getByRole("link", { name: "Email Us" }));
        fireEvent.click(screen.getByRole("link", { name: "Location" }));
        expect(close).toHaveBeenCalledTimes(4);
    });
});
