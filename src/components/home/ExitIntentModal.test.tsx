import type { AnchorHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExitIntentModal } from "./ExitIntentModal";

const mocks = vi.hoisted(() => ({ reduced: false }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({
    Link: ({ href, ...props }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: { pathname: string } }) => <a href={href.pathname} {...props} />,
}));
vi.mock("framer-motion", () => ({
    motion: { div: ({ children, ref, role, tabIndex, onClick, ...props }: HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }) =>
        <div ref={ref} role={role} tabIndex={tabIndex} onClick={onClick} aria-modal={props["aria-modal"]} aria-labelledby={props["aria-labelledby"]} aria-describedby={props["aria-describedby"]}>{children}</div> },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
    useReducedMotion: () => mocks.reduced,
}));
beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    window.history.replaceState({}, "", "/");
    mocks.reduced = false;
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const trigger = () => fireEvent(window, new Event("open-exit-intent"));

describe("exit intent presentation", () => {
    it("traps keyboard focus, isolates the background and restores focus on Escape", () => {
        const { container } = render(<><button>Previous focus</button><ExitIntentModal /></>);
        const previous = screen.getByRole("button", { name: "Previous focus" });
        previous.focus();
        trigger();
        const dialog = screen.getByRole("dialog", { name: "title" });
        const close = within(dialog).getByRole("button", { name: "closeModal" });
        const dismiss = within(dialog).getByRole("button", { name: "dismiss" });
        expect(container).toHaveAttribute("inert");
        expect(document.body.style.overflow).toBe("hidden");
        expect(close).toHaveFocus();
        fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
        expect(dismiss).toHaveFocus();
        fireEvent.keyDown(document, { key: "Tab" });
        expect(close).toHaveFocus();
        fireEvent.keyDown(document, { key: "a" });
        fireEvent.click(dialog);
        expect(dialog).toBeInTheDocument();
        fireEvent.keyDown(document, { key: "Escape" });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(container).not.toHaveAttribute("inert");
        expect(previous).toHaveFocus();
        expect(document.body.style.overflow).toBe("");
    });
    it.each(["mouseleave", "mouseout"])("opens on %s near the top once per session", event => {
        const view = render(<ExitIntentModal />);
        fireEvent(document, new MouseEvent(event, { clientY: 200 }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        fireEvent(document, new MouseEvent(event, { clientY: 0 }));
        expect(screen.getByRole("dialog")).toBeVisible();
        fireEvent.click(screen.getByRole("button", { name: "closeModal" }));
        fireEvent(document, new MouseEvent(event, { clientY: 0 }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        view.unmount();
        render(<ExitIntentModal />);
        fireEvent(document, new MouseEvent(event, { clientY: 0 }));
        act(() => vi.advanceTimersByTime(45000));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
        trigger();
        expect(screen.getByRole("dialog")).toBeVisible();
    });
    it.each(["?exit-intent=true", "?exitIntent=true", "#exit-intent"])("supports explicit preview entry %s", url => {
        mocks.reduced = true;
        sessionStorage.setItem("exitIntentShown", "true");
        window.history.replaceState({}, "", `/${url}`);
        render(<ExitIntentModal />);
        expect(screen.getByRole("dialog")).toBeVisible();
    });
    it("does not treat movement within the document as exit", () => {
        render(<ExitIntentModal />);
        fireEvent.mouseOut(document, { clientY: 0, relatedTarget: document.body });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    it("shows the timed mobile invitation and dismisses it", () => {
        render(<ExitIntentModal />);
        act(() => vi.advanceTimersByTime(44999));
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
        act(() => vi.advanceTimersByTime(1));
        const banner = screen.getByRole("complementary");
        expect(within(banner).getByRole("link")).toHaveAttribute("href", "/health-check");
        fireEvent.click(within(banner).getByRole("button"));
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
        expect(sessionStorage.getItem("exitIntentShown")).toBe("true");
    });
    it("shows a scroll invitation at 70 percent and replaces it with a manual dialog", () => {
        vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(2000);
        vi.stubGlobal("innerHeight", 1000);
        vi.stubGlobal("scrollY", 699);
        render(<ExitIntentModal />);
        fireEvent.scroll(window);
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
        vi.stubGlobal("scrollY", 700);
        fireEvent.scroll(window);
        expect(screen.getByRole("complementary")).toBeVisible();
        trigger();
        expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByRole("link")).toHaveAttribute("href", "/health-check");
        fireEvent.click(dialog.parentElement!);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        vi.unstubAllGlobals();
    });
    it("releases listeners, timers, and background isolation on unmount", () => {
        const view = render(<ExitIntentModal />);
        trigger();
        view.unmount();
        trigger();
        act(() => vi.runAllTimers());
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(document.body.style.overflow).toBe("");
        expect(vi.getTimerCount()).toBe(0);
    });
});
