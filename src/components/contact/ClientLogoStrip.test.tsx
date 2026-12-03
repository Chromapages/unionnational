import { render as renderWithRTL, screen, type RenderOptions } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClientLogoStrip } from "./ClientLogoStrip";
import { TooltipProvider } from "@/components/ui/Tooltip";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => ({ label: "Featured client logos", pause: "Pause logo scrolling", resume: "Resume logo scrolling" })[key as "label"] }));
vi.mock("next/image", () => ({ default: ({ src, alt }: React.ComponentPropsWithoutRef<"img">) => createElement("img", { src, alt }) }));

function render(view: React.ReactElement, options?: RenderOptions) {
    return renderWithRTL(view, { wrapper: TooltipProvider, ...options });
}

describe("client logo accessibility and motion controls", () => {
  beforeEach(() => { vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it.each([undefined, [], [{ alt: "Missing asset" }], [{ asset: { url: "https://cdn.example.test/logo.png" }, alt: "   " }], [{ asset: { url: "https://cdn.example.test/logo.png" } }]])("omits incomplete logos instead of exposing broken unlabeled imagery", logos => {
    render(<ClientLogoStrip logos={logos} />);
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("announces each approved logo once and supports keyboard pause/resume", async () => {
    const user = userEvent.setup();
    render(<ClientLogoStrip logos={[{ alt: "Approved client one", asset: { url: "https://cdn.example.test/one.png" } }, { alt: "Approved client two", asset: { url: "https://cdn.example.test/two.png" } }, { alt: "Incomplete" }]} />);
    expect(screen.getAllByRole("img")).toHaveLength(2);
    const button = screen.getByRole("button", { name: "Pause logo scrolling" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    button.focus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Pause logo scrolling");
    expect(button).toHaveAccessibleDescription(/Approved client one, Approved client two/);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    await user.keyboard(" ");
    expect(screen.getByRole("button", { name: "Resume logo scrolling" })).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Pause logo scrolling" })).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveAccessibleDescription("Approved client one, Approved client two");
  });

  it("hydrates without a mismatch when the browser prefers reduced motion", async () => {
    const view = <ClientLogoStrip logos={[{ alt: "Approved client", asset: { url: "https://cdn.example.test/logo.png" } }]} />;
    const container = document.createElement("div");
    container.innerHTML = renderToString(<TooltipProvider>{view}</TooltipProvider>);
    document.body.append(container);
    const defaultMatchMedia = window.matchMedia;
    vi.stubGlobal("matchMedia", (query: string) => ({
      ...defaultMatchMedia(query),
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    const consoleError = vi.spyOn(console, "error");
    const onRecoverableError = vi.fn();
    try {
      render(view, { container, hydrate: true, onRecoverableError });
      const button = screen.getByRole("button", { name: "Featured client logos" });
      expect(button).toBeDisabled();
      expect(button).not.toHaveAttribute("aria-pressed");
      await userEvent.setup().click(button);
      expect(screen.queryByRole("button", { name: "Resume logo scrolling" })).not.toBeInTheDocument();
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(consoleError.mock.calls.flat().join(" ")).not.toMatch(/hydrat/i);
    } finally {
      consoleError.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("keeps larger approved logo sets accessible without duplicate announcements", () => {
    render(<ClientLogoStrip logos={Array.from({ length: 7 }, (_, index) => ({ alt: `Approved client ${index + 1}`, asset: { url: `https://cdn.example.test/${index}.png` } }))} />);
    expect(screen.getAllByRole("img")).toHaveLength(7);
  });
});
