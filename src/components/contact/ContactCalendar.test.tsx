import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ContactCalendar } from "./ContactCalendar";
import { DEFAULT_GHL_CALENDAR_URL } from "@/lib/booking";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
afterEach(() => { cleanup(); vi.useRealTimers(); });

it("separates provider readiness from appointment signals, and recovers from a failed load", () => {
    vi.useFakeTimers();
    render(<ContactCalendar url={DEFAULT_GHL_CALENDAR_URL} />);
    const frame = screen.getByTitle<HTMLIFrameElement>("iframeTitle");
    const origin = new URL(frame.src).origin;
    const send = (source: Window | null, origin: string, data: unknown) => act(() => {
        window.dispatchEvent(new MessageEvent("message", { source, origin, data }));
    });
    const resize = "[iFrameSizer]unt-contact-calendar:610:320:init";

    fireEvent.load(frame);
    send(frame.contentWindow, "https://other.example.test", resize);
    send(window, origin, resize);
    send(frame.contentWindow, origin, ["bookingCompleted", { time: "Not confirmed" }]);
    expect(screen.getByRole("status")).toHaveTextContent("loading");
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.getByRole("alert")).toHaveTextContent("error");

    fireEvent.click(screen.getByRole("button", { name: "retry" }));
    const retry = screen.getByTitle<HTMLIFrameElement>("iframeTitle");
    expect(retry).not.toBe(frame);
    send(retry.contentWindow, origin, resize);
    expect(retry).toHaveAttribute("height", "615");
    expect(screen.queryByRole("alert")).toBeNull();
});
