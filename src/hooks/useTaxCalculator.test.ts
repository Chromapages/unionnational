import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatCurrency, useCounter, useTaxCalculator } from "./useTaxCalculator";
beforeEach(() => vi.useFakeTimers());
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
describe("illustrative tax calculator hook", () => {
    it.each([
        ["100,000", 15300, 6120, 9180], ["60,000", 9180, 6120, 3060],
        ["20,000", 3060, 3060, 0], ["invalid", 0, 0, 0],
    ])("calculates %s only after the delay", (income, oldTax, newTax, savings) => {
        const { result } = renderHook(() => useTaxCalculator({ income, enabled: true }));
        expect(result.current).toEqual({ result: null, isCalculating: true });
        act(() => vi.advanceTimersByTime(800));
        expect(result.current.isCalculating).toBe(false);
        expect(result.current.result?.oldTax).toBeCloseTo(oldTax);
        expect(result.current.result?.newTax).toBeCloseTo(newTax);
        expect(result.current.result?.savings).toBeCloseTo(savings);
    });
    it("cancels stale calculations on edit, disable and unmount", () => {
        const { result, rerender, unmount } = renderHook(useTaxCalculator, { initialProps: { income: "100000", enabled: true, delay: 100 } });
        act(() => vi.advanceTimersByTime(50));
        rerender({ income: "20000", enabled: true, delay: 100 });
        act(() => vi.advanceTimersByTime(50));
        expect(result.current.result).toBeNull();
        act(() => vi.advanceTimersByTime(50));
        expect(result.current.result?.savings).toBe(0);
        rerender({ income: "20000", enabled: false, delay: 100 });
        expect(result.current).toEqual({ result: null, isCalculating: false });
        rerender({ income: "", enabled: true, delay: 100 });
        expect(result.current.isCalculating).toBe(false);
        rerender({ income: "100000", enabled: true, delay: 100 });
        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });
    it("animates monotonically to the target, resets and cancels the frame", () => {
        let callback!: FrameRequestCallback;
        const cancel = vi.fn();
        vi.stubGlobal("requestAnimationFrame", vi.fn((fn: FrameRequestCallback) => { callback = fn; return 1; }));
        vi.stubGlobal("cancelAnimationFrame", cancel);
        const { result, rerender, unmount } = renderHook(useCounter, { initialProps: { end: 100, start: false, duration: 1000 } });
        expect(result.current).toBe(0);
        rerender({ end: 100, start: true, duration: 1000 });
        act(() => callback(10));
        act(() => callback(510));
        expect(result.current).toBe(93.75);
        act(() => callback(1010));
        expect(result.current).toBe(100);
        rerender({ end: 100, start: false, duration: 1000 });
        expect(result.current).toBe(0);
        expect(cancel).toHaveBeenCalledWith(1);
        unmount();
    });
    it("formats English and Spanish without cents", () => {
        expect(formatCurrency(1234.6)).toBe("$1,235");
        expect(formatCurrency(1234.6, "es")).toBe(new Intl.NumberFormat("es-ES", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(1234.6));
    });
});
