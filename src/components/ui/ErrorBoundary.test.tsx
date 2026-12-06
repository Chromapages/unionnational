import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "./ErrorBoundary";
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe("section error recovery", () => {
    it("contains a failed section and lets the reader retry after recovery", () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        let broken = true;
        function Section() {
            if (broken) throw new Error("Synthetic rendering failure");
            return <h2>Recovered section</h2>;
        }
        render(<><h1>Unaffected page</h1><ErrorBoundary name="Resource results"><Section /></ErrorBoundary></>);
        expect(screen.getByRole("heading", { name: "Unaffected page" })).toBeInTheDocument();
        expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong here");
        expect(log).toHaveBeenCalledWith("ErrorBoundary caught an error in [Resource results]:", expect.any(Error), expect.objectContaining({ componentStack: expect.any(String) }));
        broken = false;
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(screen.getByRole("heading", { name: "Recovered section" })).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
    it("uses a caller-provided fallback and a default diagnostic name", () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        function Section(): never { throw new Error("Synthetic failure"); }
        render(<ErrorBoundary fallback={<p>Temporarily unavailable</p>}><Section /></ErrorBoundary>);
        expect(screen.getByText("Temporarily unavailable")).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(log).toHaveBeenCalledWith("ErrorBoundary caught an error in [Unknown Component]:", expect.any(Error), expect.any(Object));
    });
});
