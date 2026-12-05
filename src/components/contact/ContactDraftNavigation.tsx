"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { usable, type CloseDrawerForLocale, type ReturnOpener } from "@/components/layout/drawer-locale-handoff";
import { Button } from "@/components/ui/Button";

export type { CloseDrawerForLocale, DrawerLocaleResult, ReturnOpener } from "@/components/layout/drawer-locale-handoff";

export type ContactProtection =
    | { kind: "clear"; reason: "pristine" | "receipt" }
    | { kind: "draft" }
    | { kind: "delivery"; reason: "sending" | "unconfirmed" | "conflict" };
export type ContactLocaleRequest = {
    nextLocale: "en" | "es";
    resume: () => void;
    getOpener: ReturnOpener;
    closeDrawerForLocale?: CloseDrawerForLocale;
    source: "dock" | "mobile-drawer" | "tablet-drawer";
};
export type ContactDraftNavigation = {
    protection: ContactProtection;
    replacementFailed: boolean;
    getProtection: () => ContactProtection;
    publish: (snapshot: ContactProtection) => void;
    clearRegistration: () => void;
    requestLocale: (request: ContactLocaleRequest) => void;
};

type Prompt = { mode: "confirm" | "notice"; nextLocale: ContactLocaleRequest["nextLocale"]; ready: boolean };
type Intent = Prompt & { resume: (() => void) | null; getOpener: ReturnOpener; disposeDrawerWait?: () => void };
const pristine = { kind: "clear", reason: "pristine" } as const;
const Context = createContext<ContactDraftNavigation | null>(null);
export function useContactDraftNavigation() { return useContext(Context); }

const deliveryMessage = { sending: "step2.sending", unconfirmed: "timeoutMessage", conflict: "conflictMessage" } as const;

export function ContactDraftNavigationProvider({ children }: { children: ReactNode }) {
    const t = useTranslations("ContactPage.localeWarning");
    const form = useTranslations("ContactPage.MultiStepForm");
    const header = useTranslations("Header");
    const [protection, setProtection] = useState<ContactProtection>(pristine);
    const [replacementFailed, setReplacementFailed] = useState(false);
    const [prompt, setPrompt] = useState<Prompt | null>(null);
    const current = useRef<ContactProtection>(pristine);
    const pending = useRef<Intent | null>(null);
    const alive = useRef(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);

    const getProtection = useCallback(() => current.current, []);
    const showPrompt = useCallback(({ mode, nextLocale, ready }: Intent) => setPrompt({ mode, nextLocale, ready }), []);
    const publish = useCallback((snapshot: ContactProtection) => {
        const previous = current.current;
        current.current = snapshot;
        const intent = pending.current;
        if (intent?.mode === "confirm" && snapshot.kind !== "draft") {
            intent.mode = "notice";
            intent.resume = null;
            showPrompt(intent);
        }
        if (previous.kind !== snapshot.kind || ("reason" in previous ? previous.reason : null) !== ("reason" in snapshot ? snapshot.reason : null)) {
            setProtection(snapshot);
        }
    }, [showPrompt]);
    const consume = useCallback(() => {
        const intent = pending.current;
        pending.current = null;
        intent?.disposeDrawerWait?.();
        const dialog = dialogRef.current;
        if (dialog?.open) dialog.close();
        setPrompt(null);
        return intent;
    }, []);
    const clearRegistration = useCallback(() => {
        publish(pristine);
        setReplacementFailed(false);
        consume();
    }, [publish, consume]);
    useLayoutEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
            const intent = pending.current;
            pending.current = null;
            intent?.disposeDrawerWait?.();
        };
    }, []);

    const requestLocale = useCallback((request: ContactLocaleRequest) => {
        if (!alive.current || pending.current || document.querySelector("dialog[open], [data-privacy-preferences-dialog]")) return;
        const snapshot = current.current;
        if (snapshot.kind === "clear" || (request.source !== "dock" && !request.closeDrawerForLocale)) return;
        const intent: Intent = {
            mode: snapshot.kind === "draft" ? "confirm" : "notice",
            nextLocale: request.nextLocale,
            resume: snapshot.kind === "draft" ? request.resume : null,
            getOpener: request.getOpener,
            ready: !request.closeDrawerForLocale,
        };
        pending.current = intent;
        setReplacementFailed(false);
        showPrompt(intent);
        if (request.closeDrawerForLocale) {
            const dispose = request.closeDrawerForLocale(result => {
                if (!alive.current || pending.current !== intent) return;
                if (result.kind === "interrupted") { consume(); return; }
                intent.getOpener = result.getOpener;
                intent.ready = true;
                showPrompt(intent);
            });
            if (pending.current === intent) intent.disposeDrawerWait = dispose;
            else dispose();
        }
    }, [consume, showPrompt]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!prompt?.ready || !pending.current?.ready || !dialog || dialog.open) return;
        if (document.querySelector("dialog[open], [data-privacy-preferences-dialog]")) { consume(); return; }
        dialog.showModal();
        closeRef.current?.focus();
    }, [prompt, consume]);
    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (prompt?.mode === "notice" && dialog?.open && !dialog.contains(document.activeElement)) closeRef.current?.focus();
    }, [prompt?.mode]);

    function restoreOpener(intent: Intent) {
        const opener = intent.getOpener();
        if (usable(opener)) opener.focus({ preventScroll: true });
        else rootRef.current?.querySelector<HTMLElement>("[data-contact-stage]")?.focus();
    }
    function dismiss() {
        const intent = consume();
        if (intent) restoreOpener(intent);
    }
    function confirm() {
        const intent = pending.current;
        if (!intent?.ready || intent.mode !== "confirm" || !intent.resume || current.current.kind !== "draft") return;
        const resume = intent.resume;
        intent.resume = null;
        consume();
        try { resume(); }
        catch { if (alive.current) setReplacementFailed(true); }
    }

    const navigation = useMemo(() => ({ protection, replacementFailed, getProtection, publish, clearRegistration, requestLocale }),
        [protection, replacementFailed, getProtection, publish, clearRegistration, requestLocale]);
    const confirming = prompt?.mode === "confirm";
    const description = confirming ? t("description") : protection.kind === "delivery" ? form(deliveryMessage[protection.reason])
        : protection.kind === "clear" && protection.reason === "receipt" ? form("success.title") : t("settled");

    useEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        const viewport = window.visualViewport;
        let frame = 0;
        function reveal(target: EventTarget | null) {
            if (!(target instanceof HTMLElement) || !target.closest("main, #site-footer") || target.closest("dialog, [role=dialog], [inert]")) return;
            // Pointer clicks on labels can focus the main landmark before mouseup.
            // Moving it here cancels the click; the skip link owns landmark scrolling.
            if (target.id === "main-content") return;
            const headerBottom = root?.querySelector("header.site-header")?.getBoundingClientRect().bottom ?? 0;
            const viewportTop = viewport?.offsetTop ?? 0;
            const top = Math.max(headerBottom, viewportTop) + 8;
            const bottom = viewportTop + (viewport?.height ?? window.innerHeight) - 8;
            if (bottom <= top) return;
            const field = target.closest("[data-contact-field]")?.getBoundingClientRect();
            const control = target.getBoundingClientRect();
            if (!control.height) return;
            const box = field && field.height <= bottom - top ? field : control;
            const delta = box.top < top || box.height > bottom - top ? box.top - top : box.bottom > bottom ? box.bottom - bottom : 0;
            if (delta) window.scrollBy({ top: delta, behavior: "instant" });
        }
        const resize = () => {
            if (frame) return;
            frame = requestAnimationFrame(() => { frame = 0; reveal(document.activeElement); });
        };
        const trackViewport = (next: EventTarget | null) => {
            viewport?.removeEventListener("resize", resize);
            if (next instanceof Element && next.closest("[data-contact-inquiry]")) viewport?.addEventListener("resize", resize);
            else { cancelAnimationFrame(frame); frame = 0; }
        };
        const focusIn = (event: FocusEvent) => { trackViewport(event.target); reveal(event.target); };
        const focusOut = (event: FocusEvent) => trackViewport(event.relatedTarget);
        root.addEventListener("focusin", focusIn);
        root.addEventListener("focusout", focusOut);
        return () => {
            root.removeEventListener("focusin", focusIn);
            root.removeEventListener("focusout", focusOut);
            trackViewport(null);
        };
    }, []);

    return (
        <Context.Provider value={navigation}>
            <div ref={rootRef} data-contact-scope>{children}</div>
            <dialog ref={dialogRef} onCancel={event => { event.preventDefault(); dismiss(); }} aria-labelledby="contact-locale-title" aria-describedby="contact-locale-description" className="m-auto max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-[calc(100%-2rem-env(safe-area-inset-left)-env(safe-area-inset-right))] max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-brand-900 shadow-xl backdrop:bg-black/60 sm:p-6">
                <h2 id="contact-locale-title" className="font-heading text-xl font-bold">{confirming ? t(prompt.nextLocale === "es" ? "switchToSpanish" : "switchToEnglish") : header("language")}</h2>
                <p id="contact-locale-description" aria-live="polite" aria-atomic="true" className="mt-3 text-sm leading-6 text-slate-700">{description}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                    <Button unstyled ref={closeRef} type="button" onClick={dismiss} className="min-h-11 rounded-lg border border-brand-900 px-4 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900">{t(confirming ? "keepEditing" : "close")}</Button>
                    {confirming && <Button unstyled type="button" onClick={confirm} className="min-h-11 rounded-lg bg-brand-900 px-4 py-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900">{t("switchAndClear")}</Button>}
                </div>
            </dialog>
        </Context.Provider>
    );
}
