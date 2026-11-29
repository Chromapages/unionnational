import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { ContactDraftNavigationProvider, useContactDraftNavigation, type CloseDrawerForLocale, type ContactDraftNavigation } from "./ContactDraftNavigation";
import { MultiStepContactForm } from "./MultiStepContactForm";
import { useLayoutEffect, useRef } from "react";

vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children, ...props }: React.ComponentProps<"a">) => <a href={href} {...props}>{children}</a> }));
vi.mock("@/app/[locale]/contact/actions", () => ({ submitContactForm: vi.fn() }));
vi.mock("@/components/seo/MetaPixel", () => ({ trackMetaEvent: vi.fn() }));
vi.mock("./ContactCalendar", () => ({ ContactCalendar: () => <p>Isolated calendar boundary</p> }));

const showModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
const close = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value(this: HTMLDialogElement) { this.setAttribute("open", ""); } });
    Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute("open"); } });
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(() => ({ length: 1 } as DOMRectList));
});
afterEach(() => {
    cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); sessionStorage.clear(); localStorage.clear();
    if (showModal) Object.defineProperty(HTMLDialogElement.prototype, "showModal", showModal); else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    if (close) Object.defineProperty(HTMLDialogElement.prototype, "close", close); else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

function Fixture({ resume, closeDrawerForLocale, withForm = true, locale = "en", capturePublish }: {
    resume: (locale: "en" | "es") => void; closeDrawerForLocale?: CloseDrawerForLocale; withForm?: boolean; locale?: "en" | "es";
    capturePublish?: (publish: ContactDraftNavigation["publish"]) => void;
}) {
    function Controls() {
        const nav = useContactDraftNavigation()!;
        const opener = useRef<HTMLButtonElement>(null);
        const publish = nav.publish;
        useLayoutEffect(() => {
            if (!withForm) publish({ kind: "draft" });
            capturePublish?.(publish);
        }, [capturePublish, publish, withForm]);
        return <button ref={opener} onClick={() => nav.requestLocale({ nextLocale: locale === "en" ? "es" : "en",
            source: closeDrawerForLocale ? "mobile-drawer" : "dock", resume: () => resume(locale === "en" ? "es" : "en"), getOpener: () => opener.current, closeDrawerForLocale })}>Locale action</button>;
    }
    return <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : es}>
        <ContactDraftNavigationProvider><Controls />{withForm && <main><MultiStepContactForm /></main>}</ContactDraftNavigationProvider>
    </NextIntlClientProvider>;
}

async function editDraft(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("radio", { name: /Reduce my tax liability/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.type(screen.getByRole("textbox", { name: "First name (required)" }), " A ");
    await user.type(screen.getByRole("textbox", { name: "Last name (required)" }), "R");
    await user.type(screen.getByRole("textbox", { name: "Email (required)" }), "person@example.test");
    await user.click(screen.getByRole("checkbox"));
}

describe("Contact-only locale protection", () => {
    it("keeps a goal-only or edited draft on cancel, and consumes the first confirmed intent once", async () => {
        const user = userEvent.setup();
        const resume = vi.fn();
        render(<Fixture resume={resume} />);
        const opener = screen.getByRole("button", { name: "Locale action" });
        await user.click(opener);
        expect(screen.queryByRole("dialog")).toBeNull();
        await user.click(screen.getByRole("radio", { name: /Reduce my tax liability/ }));
        await user.click(opener);
        const dialog = await screen.findByRole("dialog", { name: "Switch to Spanish and clear your entries?" });
        expect(within(dialog).getByRole("button", { name: "Keep editing" })).toHaveFocus();
        act(() => { dialog.dispatchEvent(new Event("cancel", { cancelable: true })); });
        expect(opener).toHaveFocus();
        expect(screen.getByRole("radio", { name: /Reduce my tax liability/ })).toBeChecked();
        expect(resume).not.toHaveBeenCalled();
        await editDraft(user);
        await user.click(opener);
        const confirm = within(await screen.findByRole("dialog")).getByRole("button", { name: "Switch and clear" });
        fireEvent.doubleClick(confirm);
        fireEvent.click(confirm);
        fireEvent.click(confirm);
        expect(resume).toHaveBeenCalledExactlyOnceWith("es");
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(screen.getByRole("textbox", { name: "First name (required)" })).toHaveValue(" A ");
        expect(screen.getByRole("checkbox")).toBeChecked();
        expect(screen.getByRole("heading", { name: "A few details about you." }).nextElementSibling).toBeEmptyDOMElement();
        expect(localStorage.length + sessionStorage.length).toBe(0);
    });

    it("reports a thrown replacement in the existing polite stage outlet and clears it only on a fresh intent", async () => {
        const user = userEvent.setup();
        const resume = vi.fn(() => { throw new DOMException("Synthetic replacement rejected"); });
        render(<Fixture resume={resume} />);
        await editDraft(user);
        const opener = screen.getByRole("button", { name: "Locale action" });
        const heading = screen.getByRole("heading", { name: "A few details about you." });
        const outlet = heading.nextElementSibling!;
        expect(outlet).toHaveAttribute("aria-live", "polite");
        expect(outlet).toHaveAttribute("aria-atomic", "true");
        await user.click(opener);
        await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Switch and clear" }));
        expect(resume).toHaveBeenCalledOnce();
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(outlet).toHaveTextContent(en.ContactPage.MultiStepForm.localeReplaceError);
        expect(heading.nextElementSibling).toBe(outlet);
        expect(screen.getByRole("textbox", { name: "Email (required)" })).toHaveValue("person@example.test");
        expect(heading).not.toHaveFocus();
        await user.clear(screen.getByRole("textbox", { name: "First name (required)" }));
        expect(outlet).toHaveTextContent(en.ContactPage.MultiStepForm.localeReplaceError);
        await user.click(opener);
        expect(outlet).toBeEmptyDOMElement();
        await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Keep editing" }));
        expect(resume).toHaveBeenCalledOnce();
    });

    it.each([[503, "timeoutMessage"], [409, "conflictMessage"], [200, "success.title"]] as const)("keeps the same close-only notice while a send settles (%s)", async (code, key) => {
        const user = userEvent.setup();
        const resume = vi.fn();
        const response = Promise.withResolvers<Response>();
        const send = vi.fn(() => response.promise);
        vi.stubGlobal("fetch", send);
        render(<Fixture resume={resume} />);
        await editDraft(user);
        await user.click(screen.getByRole("button", { name: "Send consultation request" }));
        expect(send).toHaveBeenCalledOnce();
        await user.click(screen.getByRole("button", { name: "Locale action" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Sending…")).toBeVisible();
        expect(within(dialog).getAllByRole("button").map(button => button.textContent)).toEqual(["Close"]);
        await act(async () => response.resolve(Response.json({ acknowledged: code === 200 }, { status: code })));
        const locale = en.ContactPage.MultiStepForm;
        const message = key === "success.title" ? locale.success.title : locale[key];
        expect(screen.getByRole("dialog")).toBe(dialog);
        expect(within(dialog).getByText(message)).toBeVisible();
        expect(within(dialog).queryByRole("button", { name: "Switch and clear" })).toBeNull();
        await user.click(within(dialog).getByRole("button", { name: "Close" }));
        expect(resume).not.toHaveBeenCalled();
        if (code === 200) expect(screen.getByRole("heading", { name: "Choose a time (optional)" })).toBeVisible();
        else expect(screen.getByRole("textbox", { name: "Email (required)" })).toHaveValue("person@example.test");
    });

    it("irreversibly downgrades the first pending confirmation when delivery begins during drawer exit", async () => {
        let settle!: Parameters<CloseDrawerForLocale>[0];
        let publish!: ContactDraftNavigation["publish"];
        const dispose = vi.fn();
        const closeDrawer = vi.fn<CloseDrawerForLocale>(done => { settle = done; return dispose; });
        const resume = vi.fn();
        render(<Fixture resume={resume} closeDrawerForLocale={closeDrawer} withForm={false} capturePublish={value => { publish = value; }} />);
        const opener = screen.getByRole("button", { name: "Locale action" });
        fireEvent.click(opener);
        fireEvent.click(opener);
        expect(closeDrawer).toHaveBeenCalledOnce();
        act(() => publish({ kind: "delivery", reason: "sending" }));
        act(() => publish({ kind: "clear", reason: "receipt" }));
        expect(screen.queryByRole("dialog")).toBeNull();
        act(() => settle({ kind: "closed", getOpener: () => opener }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText(en.ContactPage.MultiStepForm.success.title)).toBeVisible();
        act(() => publish({ kind: "draft" }));
        expect(within(dialog).getByText(en.ContactPage.localeWarning.settled)).toBeVisible();
        const close = within(dialog).getByRole("button", { name: "Close" });
        expect(within(dialog).getAllByRole("button")).toEqual([close]);
        fireEvent.click(close);
        expect(opener).toHaveFocus();
        expect(dispose).toHaveBeenCalledOnce();
        expect(resume).not.toHaveBeenCalled();
    });

    it("does not reopen or resume when a detached route's drawer completes late", async () => {
        let settle!: Parameters<CloseDrawerForLocale>[0];
        const dispose = vi.fn();
        const resume = vi.fn();
        const { unmount } = render(<Fixture resume={resume} closeDrawerForLocale={done => { settle = done; return dispose; }} withForm={false} />);
        fireEvent.click(screen.getByRole("button", { name: "Locale action" }));
        expect(screen.queryByRole("dialog")).toBeNull();
        unmount();
        act(() => settle({ kind: "closed", getOpener: () => null }));
        expect(dispose).toHaveBeenCalledOnce();
        expect(resume).not.toHaveBeenCalled();
        expect(screen.queryByRole("dialog")).toBeNull();
    });
});
