import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FooterNavigation } from "./FooterNavigation";
import { setTrackingChoice } from "@/lib/analytics/privacy";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: React.ComponentPropsWithoutRef<"a"> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

const groups = [
  {
    title: "Advisory",
    links: [
      { label: "Tax Planning", href: "/tax-planning" },
      { label: "All Services", href: "/services", emphasized: true },
    ],
  },
  {
    title: "Company",
    links: [{ label: "About", href: "/about" }],
  },
];

function controlledPanel(trigger: HTMLElement) {
  return document.getElementById(trigger.getAttribute("aria-controls")!)!;
}

describe("FooterNavigation", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/en");
    setTrackingChoice(true);
    (window as Window & { dataLayer?: Record<string, unknown>[] }).dataLayer = [];
  });

  it("renders collapsed mobile groups with associated semantic controls", () => {
    render(<FooterNavigation groups={groups} navigationLabel="Footer navigation" />);

    const trigger = screen.getByRole("button", { name: "Advisory" });
    const panel = controlledPanel(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("aria-labelledby", trigger.id);
    expect(panel).toHaveAttribute("hidden");
  });

  it("opens with Enter, exposes existing links, and keeps focus on the trigger", async () => {
    const user = userEvent.setup();
    render(<FooterNavigation groups={groups} navigationLabel="Footer navigation" />);

    const trigger = screen.getByRole("button", { name: "Advisory" });
    trigger.focus();
    await user.keyboard("{Enter}");

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveFocus();
    expect(within(controlledPanel(trigger)).getByRole("link", { name: "Tax Planning" })).toHaveAttribute("href", "/tax-planning");
  });

  it("records category expansion and stable child-navigation identifiers without link payload data", async () => {
    const user = userEvent.setup();
    render(<FooterNavigation groups={groups} navigationLabel="Footer navigation" />);

    const trigger = screen.getByRole("button", { name: "Advisory" });
    await user.click(trigger);

    expect((window as Window & { dataLayer?: Record<string, unknown>[] }).dataLayer).toContainEqual({
      event: "footer_navigation_group_expand",
      surface: "global_footer",
      destination_id: "footer_group_0",
      category_id: "footer_group_0",
    });
    expect(within(controlledPanel(trigger)).getByRole("link", { name: "Tax Planning" }))
      .toHaveAttribute("data-footer-category-id", "footer_group_0");
  });

  it("keeps groups independent and skips the links of a collapsed group", async () => {
    const user = userEvent.setup();
    render(<FooterNavigation groups={groups} navigationLabel="Footer navigation" />);

    const advisory = screen.getByRole("button", { name: "Advisory" });
    const company = screen.getByRole("button", { name: "Company" });
    await user.click(advisory);
    await user.click(company);
    expect(within(controlledPanel(advisory)).getByRole("link", { name: "Tax Planning" })).toBeVisible();
    const about = within(controlledPanel(company)).getByRole("link", { name: "About" });
    expect(about).toBeVisible();

    await user.click(advisory);
    expect(advisory).toHaveAttribute("aria-expanded", "false");
    expect(within(controlledPanel(advisory)).queryByRole("link")).not.toBeInTheDocument();
    await user.tab();
    expect(company).toHaveFocus();
    await user.tab();
    expect(about).toHaveFocus();
  });

  it("keeps desktop links available without opening the mobile groups", () => {
    render(<FooterNavigation groups={groups} navigationLabel="Footer navigation" />);

    const desktop = within(screen.getByTestId("footer-desktop-navigation"));
    expect(desktop.getAllByRole("link").map(link => link.getAttribute("href"))).toEqual(["/tax-planning", "/services", "/about"]);
    expect(desktop.queryByRole("button")).not.toBeInTheDocument();
  });
});
