import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useIntersectionInView } from "./useIntersectionInView";

let notify: IntersectionObserverCallback;
const observe = vi.fn(), unobserve = vi.fn(), disconnect = vi.fn();
const constructor = vi.fn();
beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("IntersectionObserver", class {
        observe = observe; unobserve = unobserve; disconnect = disconnect;
        constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit) {
            notify = callback;
            constructor(options);
        }
    });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });

function intersect(target: Element, isIntersecting: boolean) {
    act(() => notify([{ target, isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver));
}
describe("viewport observation", () => {
    it("tracks entry and exit and releases the observer on unmount", () => {
        const target = document.createElement("section");
        const { result, unmount } = renderHook(() => useIntersectionInView({ current: target }, { rootMargin: "20px", threshold: 0.5 }));
        expect(result.current).toBe(false);
        expect(constructor).toHaveBeenCalledWith({ rootMargin: "20px", threshold: 0.5 });
        expect(observe).toHaveBeenCalledWith(target);
        intersect(target, true);
        expect(result.current).toBe(true);
        intersect(target, false);
        expect(result.current).toBe(false);
        unmount();
        expect(disconnect).toHaveBeenCalled();
    });
    it("keeps once-only content revealed even after exit or option changes", () => {
        const ref = { current: document.createElement("section") };
        const { result, rerender } = renderHook(({ threshold }) => useIntersectionInView(ref, { once: true, threshold }), { initialProps: { threshold: 0 } });
        intersect(ref.current, false);
        expect(result.current).toBe(false);
        intersect(ref.current, true);
        expect(unobserve).toHaveBeenCalledWith(ref.current);
        intersect(ref.current, false);
        expect(result.current).toBe(true);
        rerender({ threshold: 1 });
        expect(constructor).toHaveBeenCalledTimes(1);
    });
    it("does not observe a missing element", () => {
        const { result } = renderHook(() => useIntersectionInView({ current: null }));
        expect(result.current).toBe(false);
        expect(constructor).not.toHaveBeenCalled();
    });
    it("reveals content without IntersectionObserver and cancels pending fallback on unmount", () => {
        vi.useFakeTimers();
        vi.stubGlobal("IntersectionObserver", undefined);
        const ref = { current: document.createElement("section") };
        const { result, unmount } = renderHook(() => useIntersectionInView(ref));
        expect(result.current).toBe(false);
        act(() => vi.runAllTimers());
        expect(result.current).toBe(true);
        unmount();
        const second = renderHook(() => useIntersectionInView(ref));
        second.unmount();
        expect(vi.getTimerCount()).toBe(0);
    });
});
