import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileInput, MobileSelect, MobileTextarea } from "./MobileInput";
afterEach(cleanup);
describe("mobile form controls", () => {
    it.each([["text", "text"], ["tel", "numeric"], ["number", "numeric"], ["email", "email"], ["url", "url"], ["search", "search"]])("chooses the %s keyboard", (type, mode) => {
        render(<MobileInput label="Value" aria-label="Value" type={type} required icon={<span>Icon</span>} />);
        const input = screen.getByLabelText("Value");
        expect(input).toHaveAttribute("inputmode", mode);
        expect(input).toBeRequired();
        fireEvent.focus(input);
        expect(screen.getByText("Value")).toHaveClass("text-gold-500/80");
        fireEvent.blur(input);
        expect(screen.getByText("Value")).not.toHaveClass("text-gold-500/80");
    });
    it("reveals a password without changing its value, and honors an explicit keyboard", () => {
        render(<MobileInput label="Secret" aria-label="Secret" type="password" defaultValue="fixture" inputMode="text" />);
        const input = screen.getByLabelText("Secret");
        fireEvent.click(screen.getByRole("button", { name: "Show password" }));
        expect(input).toHaveAttribute("type", "text");
        expect(input).toHaveValue("fixture");
        fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
        expect(input).toHaveAttribute("type", "password");
    });
    it("defers errors until blur and supports nonfloating disabled inputs", () => {
        const view = render(<MobileInput label="Email" value="" onChange={() => {}} helperText="Use work email" error="Invalid email" />);
        expect(screen.getByText("Use work email")).toBeInTheDocument();
        expect(screen.queryByText("Invalid email")).not.toBeInTheDocument();
        fireEvent.blur(screen.getByRole("textbox"));
        expect(screen.getByText("Invalid email")).toBeInTheDocument();
        view.rerender(<MobileInput label="Email" floatingLabel={false} disabled value="valid" onChange={() => {}} pattern="[a-z]+" />);
        expect(screen.getByPlaceholderText("Email")).toBeDisabled();
    });
    it("defers textarea errors until focus leaves", () => {
        render(<MobileTextarea label="Details" error="Required detail" required rows={6} />);
        const input = screen.getByRole("textbox");
        expect(input).toHaveAttribute("rows", "6");
        expect(screen.queryByText("Required detail")).not.toBeInTheDocument();
        fireEvent.focus(input);
        fireEvent.blur(input);
        expect(screen.getByText("Required detail")).toBeVisible();
    });
    it("associates select labels and merged descriptions, then announces validation after blur", () => {
        const blur = vi.fn();
        render(<><p id="external">External guidance</p><MobileSelect label="Plan" id="plan" helperText="Choose a plan" error="Choose one"
            aria-describedby="external" onBlur={blur} required options={[{ value: "", label: "Select" }, { value: "basic", label: "Basic" }]} /></>);
        const select = screen.getByRole("combobox", { name: "Plan*" });
        expect(select).toHaveAccessibleDescription("External guidance Choose a plan");
        fireEvent.change(select, { target: { value: "basic" } });
        expect(select).toHaveValue("basic");
        fireEvent.blur(select);
        expect(blur).toHaveBeenCalledTimes(1);
        expect(select).toHaveAttribute("aria-invalid", "true");
        expect(select).toHaveAccessibleDescription("External guidance Choose one");
    });
    it("generates a select id and retains caller invalid state without helper text", () => {
        render(<MobileSelect label="Plan" disabled aria-invalid options={[]} />);
        expect(screen.getByLabelText("Plan")).toBeDisabled();
        expect(screen.getByLabelText("Plan")).toHaveAttribute("aria-invalid", "true");
        expect(screen.getByLabelText("Plan")).not.toHaveAttribute("aria-describedby");
    });
});
