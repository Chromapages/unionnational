import { act, cleanup, fireEvent, render as renderWithRTL, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextIntlClientProvider } from "next-intl";
import { createElement, useLayoutEffect, useRef, useState, type PropsWithChildren, type ReactElement } from "react";
import { VaultNavbar } from "./FloatingNavbar";
import { MobileSidebar } from "@/components/ui/MobileSidebar";
import { ContactDraftNavigationProvider, useContactDraftNavigation } from "@/components/contact/ContactDraftNavigation";
import { MultiStepContactForm } from "@/components/contact/MultiStepContactForm";
import { TooltipProvider } from "@/components/ui/Tooltip";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const fixture = vi.hoisted(() => ({ locale: "en", pathname: "/", width: 320, navigation: [] as string[], replaceDocument: vi.fn(), resize: [] as Array<() => void>, intersection: [] as Array<(entries: IntersectionObserverEntry[]) => void>, media: [] as Array<{ matches: boolean; listeners: Set<() => void> }> }));
const exit = vi.hoisted(() => ({ held: false, complete: null as (() => void) | null }));
vi.mock("@/i18n/navigation", () => ({
  usePathname: () => fixture.pathname,
  getPathname: ({ href, locale }: { href: string; locale: string }) => `/${locale}${href === "/" ? "" : href}`,
  Link: ({ href, children, onClick, ...props }: React.ComponentProps<"a">) => <a {...props} href={href} onClick={event => { onClick?.(event); if (!event.defaultPrevented && href) fixture.navigation.push(href); event.preventDefault(); }}>{children}</a>,
}));
vi.mock("@/app/[locale]/contact/actions", () => ({ submitContactForm: vi.fn() }));
vi.mock("next/image", () => ({ default: ({ src, alt, onError }: React.ComponentPropsWithoutRef<"img">) => createElement("img", { src, alt, onError }) }));
vi.mock("framer-motion", async () => {
  const { createElement, forwardRef, useLayoutEffect, useRef, useState } = await import("react");
  const element = (tag: string) => forwardRef<Element, Record<string, unknown>>(({ children, variants, initial, animate, exit, transition, whileTap, ...props }, ref) => { void variants; void initial; void animate; void exit; void transition; void whileTap; return createElement(tag, { ...props, ref }, children as React.ReactNode); });
  function AnimatePresence({ children }: React.PropsWithChildren) {
    const [discarded, discard] = useState<React.ReactNode>(null);
    const mounted = useRef<React.ReactNode>(null);
    useLayoutEffect(() => {
      if (children) mounted.current = children;
      if (exit.held && !children && mounted.current) {
        const leaving = mounted.current;
        const complete = () => { if (exit.complete === complete) discard(leaving); };
        exit.complete = complete;
        return () => { exit.complete = null; };
      }
    }, [children]);
    return children || (exit.held && discarded !== mounted.current ? mounted.current : null);
  }
  return { motion: { div: element("div"), aside: element("aside"), li: element("li") }, AnimatePresence, useReducedMotion: () => false };
});

function TranslationFixture({ children }: PropsWithChildren) {
  return <NextIntlClientProvider locale={fixture.locale} messages={fixture.locale === "es" ? es : en}><TooltipProvider>{children}</TooltipProvider></NextIntlClientProvider>;
}
function render(view: ReactElement) { return renderWithRTL(view, { wrapper: TranslationFixture }); }

const realWindow = window;
const localeStorageKey = "union-national-locale";
const channels: TestLanguageChannel[] = [];
class TestLanguageChannel {
  onmessage = null;
  postMessage = vi.fn();
  close = vi.fn();
  constructor() { channels.push(this); }
}
let restoreLocale: () => void;
beforeEach(() => {
  fixture.locale = "en"; fixture.pathname = "/"; fixture.width = 320; fixture.navigation.length = 0; fixture.replaceDocument.mockReset();
  fixture.resize.length = 0; fixture.intersection.length = 0; fixture.media.length = 0;
  exit.held = false; exit.complete = null;
  channels.length = 0;
  const { href } = realWindow.location;
  const historyState = realWindow.history.state;
  const lang = document.documentElement.getAttribute("lang");
  const cookie = document.cookie.split("; ").find(value => value.startsWith("NEXT_LOCALE="));
  const storedLocale = realWindow.localStorage.getItem(localeStorageKey);
  restoreLocale = () => {
    realWindow.history.replaceState(historyState, "", href);
    if (lang === null) document.documentElement.removeAttribute("lang"); else document.documentElement.lang = lang;
    document.cookie = `${cookie ?? "NEXT_LOCALE=; max-age=0"}; path=/`;
    if (storedLocale === null) realWindow.localStorage.removeItem(localeStorageKey); else realWindow.localStorage.setItem(localeStorageKey, storedLocale);
  };
  vi.stubGlobal("BroadcastChannel", TestLanguageChannel);
  // jsdom's Location.replace is unforgeable; keep real URL/DOM/storage and intercept only replacement.
  vi.stubGlobal("window", new Proxy(realWindow, {
    get(target, property) {
      if (property === "location") return { href: target.location.href, search: target.location.search, hash: target.location.hash, replace: fixture.replaceDocument };
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  }));
  vi.stubGlobal("ResizeObserver", class { constructor(callback: () => void) { fixture.resize.push(callback); } observe() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { constructor(callback: (entries: IntersectionObserverEntry[]) => void) { fixture.intersection.push(callback); } observe() {} disconnect() {} });
  vi.spyOn(window, "matchMedia").mockImplementation(query => {
    const media = { matches: fixture.width >= Number(query.match(/min-width: (\d+)px/)?.[1] ?? Infinity), listeners: new Set<() => void>() }; fixture.media.push(media);
    return { media: query, get matches() { return media.matches; }, onchange: null, addEventListener: (_name: string, listener: unknown) => { if (typeof listener === "function") media.listeners.add(listener as () => void); }, removeEventListener: (_name: string, listener: unknown) => { if (typeof listener === "function") media.listeners.delete(listener as () => void); }, addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: () => true };
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); restoreLocale(); document.body.style.overflow = ""; document.documentElement.style.removeProperty("--header-height"); });
function DrawerHarness({ initiallyInert = false }: { initiallyInert?: boolean }) {
  const [open, setOpen] = useState(false);
  const returnFocusRef = useRef<HTMLButtonElement>(null);
  return <><header><button ref={returnFocusRef} onClick={() => setOpen(true)}>Open test drawer</button></header><main>Background page</main><footer {...(initiallyInert ? { inert: true } : {})}>Existing footer</footer><MobileSidebar isOpen={open} onClose={() => setOpen(false)} returnFocusRef={returnFocusRef} /></>;
}

describe("navbar navigation and responsive controls", () => {
  it.each([["en", "Apply", "application-page"], ["es", "Solicitar", "application-es"]])("offers the %s application outside the menu", (locale, label, path) => {
    fixture.locale = locale;
    render(<VaultNavbar />);
    const link = screen.getByRole("link", { name: label });
    expect(link).toHaveAttribute("href", `https://unionnationaltaxsolution.com/${path}`);
    expect(link).toHaveAttribute("referrerpolicy", "no-referrer");
  });

  it("opens the mobile drawer from its accessible trigger and restores focus on Escape", async () => {
    const user = userEvent.setup();
    render(<VaultNavbar />);
    const opener = screen.getByRole("button", { name: "Open menu" });
    await user.click(opener);
    expect(opener).toHaveAttribute("aria-expanded", "true");
    const dialog = screen.getByRole("dialog", { name: "Mobile navigation" });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Close menu" })).toHaveFocus());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("shows the five reference links and closes the drawer on laptop resize", async () => {
    const user = userEvent.setup();
    render(<VaultNavbar />);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(realWindow.matchMedia).toHaveBeenCalledWith("(min-width: 1280px)");
    for (const label of ["Who We Help", "Guides & Tools", "About", "Shop"]) {
      expect(within(nav).getByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(within(nav).getAllByRole("link")).toHaveLength(4);
    expect(within(nav).getByRole("button", { name: "Services" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More Options" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    expect(document.body.style.overflow).toBe("hidden");
    act(() => { fixture.media.forEach(media => { media.matches = true; media.listeners.forEach(listener => listener()); }); });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
    await waitFor(() => expect(screen.getByRole("link", { name: /Union National Tax/i })).toHaveFocus());
  });

  it("uses the Spanish request action on the S-Corp route across header sizes", () => {
    fixture.locale = "es"; fixture.pathname = "/s-corp-tax-advantage";
    render(<VaultNavbar siteSettings={{ companyName: "Approved company", ctaButtonUrl: "/custom-booking", ctaButtonTextLocalized: "Custom CTA" }} />);
    const links = screen.getAllByRole("link", { name: "Solicitar una llamada de estrategia" });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", "/contact");
    expect(screen.queryByRole("link", { name: "Custom CTA" })).toBeNull();
    expect(screen.getByRole("button", { name: /Abrir/ })).toHaveAttribute("aria-controls", "mobile-navigation");
  });

  it("marks the parent industry navigation active for an industry detail page", () => {
    fixture.pathname = "/industries/construction";
    render(<VaultNavbar />);
    expect(screen.getByRole("link", { name: "Who We Help" })).toHaveAttribute("aria-current", "page");
  });

  it("shows a readable company fallback after image failure and retries a replacement CMS logo", () => {
    const { rerender } = render(<VaultNavbar siteSettings={{ companyName: "Approved company", logo: { asset: { url: "https://cdn.example.test/logo-one.png" } } }} />);
    fireEvent.error(screen.getByRole("img", { name: "Approved company" }));
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("Approved company")).toBeInTheDocument();
    rerender(<VaultNavbar siteSettings={{ companyName: "Approved company", logoAlt: { asset: { url: "https://cdn.example.test/logo-two.png" } } }} />);
    expect(screen.getByRole("img", { name: "Approved company" })).toHaveAttribute("src", "https://cdn.example.test/logo-two.png");
  });

  it("ignores configured booking overrides and prevents duplicate request navigation", () => {
    vi.useFakeTimers();
    render(<VaultNavbar siteSettings={{ ctaButtonTextLocalized: "Discuss my plan", ctaButtonUrl: "/book#details" }} />);
    const cta = screen.getByText("Request a Strategy Call");
    fireEvent.click(cta); fireEvent.click(cta);
    expect(fixture.navigation).toEqual(["/contact"]);
    act(() => vi.advanceTimersByTime(751));
    fireEvent.click(cta);
    expect(fixture.navigation).toEqual(["/contact", "/contact"]);
  });

  it("updates the layout offset and compact state when header geometry/scroll visibility changes", () => {
    let height = 64;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ height, width: 100, x: 0, y: 0, top: 0, right: 100, bottom: height, left: 0, toJSON: () => ({}) }));
    render(<VaultNavbar />);
    expect(document.documentElement.style.getPropertyValue("--header-height")).toBe("64px");
    height = 80; act(() => fixture.resize.forEach(callback => callback()));
    expect(document.documentElement.style.getPropertyValue("--header-height")).toBe("80px");
    act(() => fixture.intersection.forEach(callback => callback([{ isIntersecting: false } as IntersectionObserverEntry])));
    expect(document.querySelector("header")).toHaveAttribute("data-compact", "true");
  });
});

describe("mobile drawer focus and locale behavior", () => {
  it("isolates the background, contains Tab/Shift-Tab, and restores pre-existing inert/scroll state", async () => {
    const user = userEvent.setup();
    document.body.style.overflow = "auto";
    render(<DrawerHarness initiallyInert />);
    const opener = screen.getByRole("button", { name: "Open test drawer" });
    await user.click(opener);
    const dialog = screen.getByRole("dialog");
    const first = within(dialog).getByRole("button", { name: "Close menu" });
    await waitFor(() => expect(first).toHaveFocus());
    expect(document.querySelector("main")).toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("hidden");
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'));
    const last = focusable[focusable.length - 1];
    last.focus(); await user.tab(); expect(first).toHaveFocus();
    await user.tab({ shift: true }); expect(last).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(opener).toHaveFocus());
    expect(document.querySelector("main")).not.toHaveAttribute("inert");
    expect(document.querySelector("footer")).toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("auto");
  });

  it("closes after a real navigation link and gives the correct active route", async () => {
    fixture.pathname = "/resources";
    const user = userEvent.setup();
    render(<DrawerHarness />);
    await user.click(screen.getByRole("button", { name: "Open test drawer" }));
    const resources = within(screen.getByRole("dialog")).getByRole("link", { name: "Guides & Tools" });
    expect(resources).toHaveAttribute("aria-current", "page");
    await user.click(resources);
    expect(fixture.navigation).toEqual(["/resources"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes a drawer when a route changes outside its link handlers", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DrawerHarness />);
    await user.click(screen.getByRole("button", { name: "Open test drawer" }));
    fixture.pathname = "/shop"; rerender(<DrawerHarness />);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("uses one localized request action on the S-Corp route and closes when language changes", async () => {
    fixture.pathname = "/s-corp-tax-advantage"; fixture.locale = "es";
    const user = userEvent.setup();
    render(<DrawerHarness />);
    await user.click(screen.getByRole("button", { name: "Open test drawer" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("link", { name: "Solicitar una llamada de estrategia" })).toHaveAttribute("href", "/contact");
    expect(within(dialog).queryByRole("link", { name: "Contacto" })).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: /Cambiar a inglés/ }));
    expect(fixture.replaceDocument).toHaveBeenCalledExactlyOnceWith("/en/s-corp-tax-advantage");
    expect(document.documentElement.lang).toBe("en");
    expect(channels.some(channel => channel.postMessage.mock.calls.some(([value]) => value.locale === "en"))).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes from the overlay without trapping subsequent page input", async () => {
    const user = userEvent.setup();
    render(<DrawerHarness />);
    await user.click(screen.getByRole("button", { name: "Open test drawer" }));
    const overlay = document.querySelector('[data-slot="sheet-overlay"]');
    expect(overlay).toBeDefined();
    fireEvent.click(overlay!);
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(screen.getByRole("button", { name: "Open test drawer" })).toHaveFocus());
  });
});

describe("tablet modal navigation", () => {
  beforeEach(() => {
    fixture.width = 820;
    const rect = new DOMRect(0, 0, 48, 48);
    // JSDOM has no layout; browser tests cover CSS-hidden header controls.
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue(Object.assign([rect], { item: (index: number) => index === 0 ? rect : null }));
  });

  it.each(["en", "es"] as const)("contains keyboard focus and restores background state in %s", async (locale) => {
    fixture.locale = locale;
    const labels = (await import(`@/messages/${locale}.json`)).default.Header;
    const user = userEvent.setup();
    document.body.style.overflow = "auto";
    const { container } = render(<>
      <VaultNavbar />
      <main><button>Background action</button></main>
      <footer inert>Existing footer</footer>
      <style nonce="fixture">{"#nprogress { pointer-events: none; }"}</style>
    </>);
    const progressStyle = container.querySelector("style");
    const opener = screen.getByRole("button", { name: labels.openMenu });
    await user.click(opener);
    const dialog = screen.getByRole("dialog", { name: labels.mainNavigationAria });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    const panel = within(dialog.querySelector("#tablet-navigation")!);
    const services = panel.getByRole("button", { name: labels.services });
    await waitFor(() => expect(services).toHaveFocus());
    expect(document.querySelector("main")).toHaveAttribute("inert");
    expect(progressStyle).toBeInTheDocument();
    expect(progressStyle).not.toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("hidden");
    expect(within(dialog).getByRole("button", { name: labels.closeMenu })).toBe(opener);

    const language = panel.getByRole("button", { name: `${labels.language}: ${locale.toUpperCase()}` });
    const logo = within(dialog).getByRole("link", { name: new RegExp(labels.defaultCompanyName) });
    logo.focus(); await user.tab({ shift: true }); expect(language).toHaveFocus();
    await user.tab(); expect(logo).toHaveFocus();
    services.focus(); await user.tab();
    expect(panel.getByRole("link", { name: labels.industries })).toHaveFocus();

    await user.click(services);
    expect(services).toHaveAttribute("aria-expanded", "true");
    await user.tab();
    expect(document.activeElement).toHaveAttribute("href", "/s-corp-tax-advantage");
    await user.click(services);
    services.focus(); await user.tab();
    expect(panel.getByRole("link", { name: labels.industries })).toHaveFocus();

    screen.getByText("Background action").focus();
    expect(services).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(opener).toHaveFocus());
    expect(document.querySelector("main")).not.toHaveAttribute("inert");
    expect(document.querySelector("footer")).toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("auto");
  });

  it("keeps the header close control operable by keyboard", async () => {
    const user = userEvent.setup();
    render(<VaultNavbar />);
    const opener = screen.getByRole("button", { name: "Open menu" });
    await user.click(opener);
    const dialog = screen.getByRole("dialog");
    await waitFor(() => expect(within(dialog.querySelector("#tablet-navigation")!).getByRole("button", { name: "Services" })).toHaveFocus());
    await user.tab({ shift: true });
    expect(opener).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("returns focus to the visible logo when resizing hides the tablet trigger", async () => {
    const user = userEvent.setup();
    render(<><VaultNavbar /><main>Background</main></>);
    const opener = screen.getByRole("button", { name: "Open menu" });
    await user.click(opener);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    const rect = new DOMRect(0, 0, 48, 48);
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(function (this: HTMLElement) {
      return this === opener ? Object.assign([], { item: () => null }) : Object.assign([rect], { item: (index: number) => index === 0 ? rect : null });
    });
    act(() => { fixture.media.forEach(media => { media.matches = true; media.listeners.forEach(listener => listener()); }); });
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(screen.getByRole("link", { name: /Union National Tax home/ })).toHaveFocus());
    expect(document.querySelector("main")).not.toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("");
  });

  it("closes on route changes and restores scroll and background state on unmount", async () => {
    const user = userEvent.setup();
    const view = <><VaultNavbar /><main>Background</main></>;
    const { rerender, unmount } = render(view);
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    fixture.pathname = "/shop";
    rerender(<><VaultNavbar /><main>Background</main></>);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.querySelector("main")).not.toHaveAttribute("inert");
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    expect(document.querySelector("main")).toHaveAttribute("inert");
    const main = document.querySelector("main");
    unmount();
    expect(main).not.toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("");
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    expect(outside).toHaveFocus();
    outside.remove();
  });
});

function ProtectedContact({ withForm = false, showNavbar = true }: { withForm?: boolean; showNavbar?: boolean }) {
  const { publish } = useContactDraftNavigation()!;
  useLayoutEffect(() => { if (!withForm) publish({ kind: "draft" }); }, [publish, withForm]);
  return <>
    {showNavbar && <VaultNavbar />}
    <main>{withForm ? <MultiStepContactForm /> : <button type="button">Resume page task</button>}</main>
    <footer inert>Existing inert footer</footer>
    <dialog aria-label="Privacy preferences"><button type="button">Close preferences</button></dialog>
  </>;
}

const protectedPage = (props?: React.ComponentProps<typeof ProtectedContact>) =>
  <ContactDraftNavigationProvider><ProtectedContact {...props} /></ContactDraftNavigationProvider>;
const warningName = en.ContactPage.localeWarning.switchToSpanish;

async function beginDrawerHandoff(user: UserEvent) {
  const replacements = fixture.replaceDocument.mock.calls.length;
  const opener = screen.getByRole("button", { name: "Open menu" });
  const main = screen.getByRole("main");
  await user.click(opener);
  const drawer = screen.getByRole("dialog");
  const panel = fixture.width === 320 ? drawer : drawer.querySelector<HTMLElement>("#tablet-navigation")!;
  const focused = within(panel).getByRole("button", { name: fixture.width === 320 ? "Close menu" : "Services" });
  await waitFor(() => expect(focused).toHaveFocus());
  expect(main).toHaveAttribute("inert");
  expect(document.body.style.overflow).toBe("hidden");
  const channel = channels.at(-1)!;
  const panelQueries = within(panel);
  const language = panelQueries.getByRole("button", { name: fixture.width === 320 ? /switch to Spanish/i : "Language: EN" });
  await user.click(language);
  if (fixture.width !== 320) await user.click(panelQueries.getByRole("button", { name: "Español" }));
  const finish = exit.complete;
  if (!finish) throw new Error("Motion did not retain the exiting drawer");
  expect(panel).toBeInTheDocument();
  expect(language).toBeInTheDocument();
  expect(channel.close).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog", { name: warningName })).toBeNull();
  expect(fixture.replaceDocument).toHaveBeenCalledTimes(replacements);
  expectReleased(main);
  return { opener, main, panel, focused, language, channel, finish };
}

function expectReleased(main: HTMLElement) {
  expect(main).not.toHaveAttribute("inert");
  expect(screen.getByText("Existing inert footer")).toHaveAttribute("inert");
  expect(document.body.style.overflow).toBe("auto");
}

describe.each([320, 820])("protected Contact drawer at %s px", width => {
  const prototype = HTMLDialogElement.prototype;
  const oldShow = Object.getOwnPropertyDescriptor(prototype, "showModal");
  const oldClose = Object.getOwnPropertyDescriptor(prototype, "close");
  const openedFrom: (Element | null)[] = [];
  let hidden: Set<HTMLElement>;

  beforeEach(() => {
    fixture.width = width;
    fixture.pathname = "/contact";
    exit.held = true;
    document.body.style.overflow = "auto";
    openedFrom.length = 0;
    hidden = new Set();
    const rect = new DOMRect(0, 0, 48, 48);
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(function (this: HTMLElement) {
      const rects = hidden.has(this) ? [] : [rect];
      return Object.assign(rects, { item: (index: number) => rects[index] ?? null });
    });
    Object.defineProperty(prototype, "showModal", { configurable: true, value(this: HTMLDialogElement) {
      openedFrom.push(document.activeElement);
      this.setAttribute("open", "");
    } });
    Object.defineProperty(prototype, "close", { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute("open"); } });
  });

  afterEach(() => {
    if (oldShow) Object.defineProperty(prototype, "showModal", oldShow); else Reflect.deleteProperty(prototype, "showModal");
    if (oldClose) Object.defineProperty(prototype, "close", oldClose); else Reflect.deleteProperty(prototype, "close");
  });

  it.each([false, true])("waits for detach and restores the visible opener (toggle hidden=%s)", async toggleHidden => {
    const user = userEvent.setup();
    render(protectedPage());
    const { opener, main, panel, finish } = await beginDrawerHandoff(user);
    const logo = screen.getByRole("link", { name: "Union National Tax home" });
    if (toggleHidden) hidden.add(opener);
    const expectedOpener = toggleHidden ? logo : opener;
    expect(openedFrom).toEqual([]);
    act(finish);
    const warning = screen.getByRole("dialog", { name: warningName });
    expect(panel).not.toBeInTheDocument();
    expect(openedFrom).toEqual([expectedOpener]);
    const keepEditing = within(warning).getByRole("button", { name: "Keep editing" });
    expect(keepEditing).toHaveFocus();
    await user.click(keepEditing);
    expect(expectedOpener).toHaveFocus();
    expectReleased(main);
    expect(fixture.replaceDocument).not.toHaveBeenCalled();
  });

  it("drops an old intent when the user reopens before detach and later closes the reopened drawer", async () => {
    const user = userEvent.setup();
    render(protectedPage());
    const { opener, main, panel, focused, finish: staleFinish } = await beginDrawerHandoff(user);
    await user.click(opener);
    await waitFor(() => expect(focused).toHaveFocus());
    act(staleFinish);
    expect(panel).toBeInTheDocument();
    expect(focused).toHaveFocus();
    expect(main).toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("hidden");
    expect(openedFrom).toEqual([]);
    await user.keyboard("{Escape}");
    const finish = exit.complete!;
    expect(finish).not.toBe(staleFinish);
    act(finish);
    expect(panel).not.toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
    expectReleased(main);
    expect(openedFrom).toEqual([]);
    expect(fixture.replaceDocument).not.toHaveBeenCalled();
  });

  it("consumes the pending handoff on drawer-owner unmount without stealing page focus", async () => {
    const user = userEvent.setup();
    const { rerender } = render(protectedPage());
    const { main, panel, finish } = await beginDrawerHandoff(user);
    const pageAction = screen.getByRole("button", { name: "Resume page task" });
    await user.click(pageAction);
    rerender(protectedPage({ showNavbar: false }));
    act(finish);
    expect(panel).not.toBeInTheDocument();
    expect(pageAction).toHaveFocus();
    expectReleased(main);
    expect(openedFrom).toEqual([]);
    expect(fixture.replaceDocument).not.toHaveBeenCalled();
    rerender(protectedPage());
    const fresh = await beginDrawerHandoff(user);
    act(fresh.finish);
    expect(screen.getByRole("dialog", { name: warningName })).toBeVisible();
  });

  it("does not open a warning when both persistent openers become unusable", async () => {
    const user = userEvent.setup();
    render(protectedPage());
    const { opener, main, panel, finish } = await beginDrawerHandoff(user);
    hidden.add(opener);
    hidden.add(screen.getByRole("link", { name: "Union National Tax home" }));
    const pageAction = screen.getByRole("button", { name: "Resume page task" });
    await user.click(pageAction);
    act(finish);
    expect(panel).not.toBeInTheDocument();
    expect(pageAction).toHaveFocus();
    expectReleased(main);
    expect(openedFrom).toEqual([]);
    expect(fixture.replaceDocument).not.toHaveBeenCalled();
    hidden.delete(opener);
    const fresh = await beginDrawerHandoff(user);
    act(fresh.finish);
    expect(screen.getByRole("dialog", { name: warningName })).toBeVisible();
  });

  it("preserves the competing native modal and does not replay the canceled handoff", async () => {
    const user = userEvent.setup();
    render(protectedPage());
    const { main, panel, finish } = await beginDrawerHandoff(user);
    const preferences = document.querySelector<HTMLDialogElement>('dialog[aria-label="Privacy preferences"]')!;
    // Native showModal makes the rest of the document inert; jsdom only gets the open attribute.
    const focus = HTMLElement.prototype.focus;
    vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement, options) {
      if (!preferences.open || preferences.contains(this)) focus.call(this, options);
    });
    preferences.showModal();
    const closePreferences = within(preferences).getByRole("button", { name: "Close preferences" });
    closePreferences.focus();
    expect(fireEvent.keyDown(closePreferences, { key: "Escape" })).toBe(true);
    act(finish);
    expect(panel).not.toBeInTheDocument();
    expect(screen.getAllByRole("dialog")).toEqual([preferences]);
    expect(closePreferences).toHaveFocus();
    expect(openedFrom).toHaveLength(1);
    expectReleased(main);
    preferences.close();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(fixture.replaceDocument).not.toHaveBeenCalled();
    const fresh = await beginDrawerHandoff(user);
    act(fresh.finish);
    expect(screen.getByRole("dialog", { name: warningName })).toBeVisible();
  });

  it("confirms from a detached switcher without changing the surviving draft or shared locale", async () => {
    const user = userEvent.setup();
    const from = "/en/contact?src=fixture#inquiry";
    const to = "/es/contact?src=fixture#inquiry";
    const stored = '{"locale":"en","updatedAt":1}';
    const send = vi.fn().mockRejectedValue(new Error("Network is disabled for this regression"));
    vi.stubGlobal("fetch", send);
    realWindow.history.replaceState(null, "", from);
    document.cookie = "NEXT_LOCALE=en; path=/";
    localStorage.setItem(localeStorageKey, stored);
    const cookieBefore = document.cookie;
    const localBefore = Object.entries(localStorage);
    const sessionBefore = Object.entries(sessionStorage);
    fixture.replaceDocument.mockImplementationOnce(() => { throw new DOMException("Fixture replacement rejected"); });
    render(protectedPage({ withForm: true }));
    await user.click(screen.getByRole("radio", { name: /Reduce my tax liability/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const heading = screen.getByRole("heading", { name: "A few details about you." });
    const outlet = heading.nextElementSibling!;
    const firstName = screen.getByRole("textbox", { name: "First name (required)" });
    const lastName = screen.getByRole("textbox", { name: "Last name (required)" });
    const email = screen.getByRole("textbox", { name: "Email (required)" });
    const message = screen.getByRole("textbox", { name: "Message (optional)" });
    const consent = screen.getByRole("checkbox");
    await user.type(firstName, " A ");
    await user.type(lastName, "R");
    await user.type(email, "person@example.test");
    await user.type(message, " Fixture inquiry ");
    await user.click(consent);
    expect(outlet).toHaveAttribute("role", "status");
    expect(outlet).toHaveAttribute("aria-live", "polite");
    expect(outlet).toHaveAttribute("aria-atomic", "true");
    expect(outlet).toBeEmptyDOMElement();

    function expectSurvivingDocument(note: string) {
      expect(screen.getByRole("heading", { name: "A few details about you." })).toBe(heading);
      expect(heading.nextElementSibling).toBe(outlet);
      expect(screen.getByText("Step 2 of 2 · Details")).toHaveAttribute("aria-current", "step");
      expect(screen.getByText("Selected goal:").parentElement).toHaveTextContent("Selected goal: Reduce my tax liability");
      expect(firstName).toHaveValue(" A ");
      expect(lastName).toHaveValue("R");
      expect(email).toHaveValue("person@example.test");
      expect(message).toHaveValue(note);
      expect(consent).toBeChecked();
      expect(document.documentElement.lang).toBe("en");
      expect(document.cookie).toBe(cookieBefore);
      expect(Object.entries(localStorage)).toEqual(localBefore);
      expect(Object.entries(sessionStorage)).toEqual(sessionBefore);
      const { pathname, search, hash } = realWindow.location;
      expect(`${pathname}${search}${hash}`).toBe(from);
      for (const channel of channels) expect(channel.postMessage).not.toHaveBeenCalled();
      expect(send).not.toHaveBeenCalled();
    }

    for (const attempt of ["throw", "stay"] as const) {
      const previousCalls = fixture.replaceDocument.mock.calls.length;
      const { panel, language, channel, finish } = await beginDrawerHandoff(user);
      expect(outlet).toBeEmptyDOMElement();
      act(finish);
      expect(panel).not.toBeInTheDocument();
      expect(language).not.toBeInTheDocument();
      expect(channel.close).toHaveBeenCalledOnce();
      const dialog = screen.getByRole("dialog", { name: warningName });
      const confirm = within(dialog).getByRole("button", { name: "Switch and clear" });
      act(() => {
        fireEvent.click(confirm);
        fireEvent.click(confirm);
      });
      expect(fixture.replaceDocument.mock.calls.slice(previousCalls)).toEqual([[to]]);
      expect(screen.queryByRole("dialog", { name: warningName })).toBeNull();
      expectSurvivingDocument(attempt === "throw" ? " Fixture inquiry " : " Updated inquiry ");
      if (attempt === "throw") {
        expect(outlet).toHaveTextContent(en.ContactPage.MultiStepForm.localeReplaceError);
        expect(heading).not.toHaveFocus();
        await user.clear(message);
        await user.type(message, " Updated inquiry ");
        expect(outlet).toHaveTextContent(en.ContactPage.MultiStepForm.localeReplaceError);
      } else expect(outlet).toBeEmptyDOMElement();
    }
  });
});
