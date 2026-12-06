import type { HTMLAttributes, ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BottomSheet, QuickSheet } from "./BottomSheet";
import { TravelIncentiveDisclaimer } from "./TravelIncentiveDisclaimer";
import { SafeAreaProvider, useSafeArea } from "./SafeAreaProvider";
vi.mock("framer-motion", () => ({
    motion: { div: ({ children, role, onClick, className, style, ...props }: HTMLAttributes<HTMLDivElement>) =>
        <div role={role} onClick={onClick} className={className} style={style} aria-labelledby={props["aria-labelledby"]}>{children}</div> },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/ui/RevealOnScroll", () => ({ RevealOnScroll: ({ children }: { children: ReactNode }) => children }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("sheet and disclosure controls", () => {
    it("locks scrolling and routes Escape, close, and backdrop dismissal", () => {
        const close = vi.fn();
        const view = render(<BottomSheet isOpen={false} onClose={close} title="Details">Content</BottomSheet>);
        fireEvent.keyDown(document, { key: "Escape" });
        expect(close).not.toHaveBeenCalled();
        view.rerender(<BottomSheet isOpen onClose={close} title="Details" maxHeight="80vh">Content</BottomSheet>);
        expect(screen.getByRole("dialog", { name: "Details" })).toHaveStyle({ maxHeight: "80vh" });
        expect(document.body.style.overflow).toBe("hidden");
        fireEvent.keyDown(document, { key: "Enter" });
        expect(close).not.toHaveBeenCalled();
        fireEvent.keyDown(document, { key: "Escape" });
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        fireEvent.click(view.container.querySelector('[aria-hidden="true"]') || view.container.firstElementChild!);
        expect(close).toHaveBeenCalledTimes(3);
        view.unmount();
        expect(document.body.style.overflow).toBe("");
        fireEvent.keyDown(document, { key: "Escape" });
        expect(close).toHaveBeenCalledTimes(3);
    });
    it("supports a headerless sheet and a quick action backdrop", () => {
        const close = vi.fn();
        const view = render(<BottomSheet isOpen onClose={close} showHandle={false}>Actions</BottomSheet>);
        expect(screen.getByRole("dialog")).not.toHaveAttribute("aria-labelledby");
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        view.rerender(<QuickSheet isOpen={false} onClose={close}>Quick actions</QuickSheet>);
        expect(screen.queryByText("Quick actions")).not.toBeInTheDocument();
        view.rerender(<QuickSheet isOpen onClose={close}>Quick actions</QuickSheet>);
        expect(screen.getByText("Quick actions")).toBeInTheDocument();
        fireEvent.click(view.container.firstElementChild!);
        expect(close).toHaveBeenCalledOnce();
    });
    it("displays complete travel terms and supports each dismissal control", () => {
        const view = render(<TravelIncentiveDisclaimer />);
        const open = screen.getByRole("button", { name: "Read Full Disclosure" });
        fireEvent.click(open);
        expect(document.body.style.overflow).toBe("hidden");
        const heading = screen.getByRole("heading", { name: "Travel Incentive Disclosure" });
        fireEvent.click(heading);
        expect(heading).toBeInTheDocument();
        expect(screen.getByText(/not a free hotel stay/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "I Understand" }));
        expect(screen.queryByRole("heading", { name: "Travel Incentive Disclosure" })).not.toBeInTheDocument();
        fireEvent.click(open);
        fireEvent.click(screen.getAllByRole("button").find(button => !button.textContent)!);
        expect(screen.queryByRole("heading", { name: "Travel Incentive Disclosure" })).not.toBeInTheDocument();
        fireEvent.click(open);
        fireEvent.click(view.container.querySelector(".cursor-pointer")!);
        expect(screen.queryByRole("heading", { name: "Travel Incentive Disclosure" })).not.toBeInTheDocument();
        expect(document.body.style.overflow).toBe("unset");
    });
});
function KeyboardState() {
    const { isKeyboardOpen } = useSafeArea();
    return <output>{isKeyboardOpen ? "Keyboard open" : "Keyboard closed"}</output>;
}
describe("visual viewport keyboard detection", () => {
    it("updates keyboard visibility and releases the viewport subscription", () => {
        const viewport = Object.assign(new EventTarget(), { height: 800 });
        vi.stubGlobal("visualViewport", viewport);
        vi.stubGlobal("innerHeight", 800);
        const remove = vi.spyOn(viewport, "removeEventListener");
        const view = render(<SafeAreaProvider><KeyboardState /></SafeAreaProvider>);
        expect(screen.getByText("Keyboard closed")).toBeInTheDocument();
        viewport.height = 400;
        act(() => viewport.dispatchEvent(new Event("resize")));
        expect(screen.getByText("Keyboard open")).toBeInTheDocument();
        viewport.height = 800;
        act(() => viewport.dispatchEvent(new Event("resize")));
        expect(screen.getByText("Keyboard closed")).toBeInTheDocument();
        fireEvent.resize(window);
        view.unmount();
        expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
    });
    it("keeps a closed default when the visual viewport is unavailable", () => {
        vi.stubGlobal("visualViewport", undefined);
        render(<SafeAreaProvider><KeyboardState /></SafeAreaProvider>);
        expect(screen.getByText("Keyboard closed")).toBeInTheDocument();
    });
});
