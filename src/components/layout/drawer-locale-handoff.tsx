"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";

export type ReturnOpener = () => HTMLElement | null;
export type DrawerLocaleResult = { kind: "closed"; getOpener: ReturnOpener } | { kind: "interrupted" };
export type CloseDrawerForLocale = (settle: (result: DrawerLocaleResult) => void) => () => void;

export function usable(el: HTMLElement | null): el is HTMLElement {
    return Boolean(el?.isConnected && el.getClientRects().length && !el.closest("[inert], [hidden]") && !el.matches(":disabled"));
}

export function useDrawerLocaleHandoff(isOpen: boolean, onClose: () => void, panel: RefObject<HTMLElement | null>, getOpener?: ReturnOpener) {
    type Job = { panel: HTMLElement; settle: (result: DrawerLocaleResult) => void; released: boolean; detached: boolean };
    const pending = useRef<Job | null>(null);
    const closing = useRef(false);
    const interrupt = useCallback(() => {
        const job = pending.current;
        pending.current = null;
        job?.settle({ kind: "interrupted" });
    }, []);
    useLayoutEffect(() => interrupt, [interrupt]);
    useLayoutEffect(() => {
        if (!isOpen) { closing.current = true; return; }
        if (closing.current) interrupt();
        closing.current = false;
    }, [isOpen, interrupt]);

    const finish = useCallback((job: Job) => {
        if (pending.current !== job || !job.released || !job.detached) return;
        pending.current = null;
        const opener = getOpener?.() ?? null;
        if (usable(opener)) opener.focus({ preventScroll: true });
        if (getOpener && opener && document.activeElement === opener) job.settle({ kind: "closed", getOpener });
        else job.settle({ kind: "interrupted" });
    }, [getOpener]);
    const release = useCallback((node: HTMLElement) => {
        const job = pending.current;
        if (!job || job.panel !== node) return false;
        job.released = true;
        finish(job);
        return true;
    }, [finish]);
    const detached = useCallback((node: HTMLElement) => {
        const job = pending.current;
        if (!job || job.panel !== node) return;
        job.detached = true;
        finish(job);
    }, [finish]);
    const closeDrawerForLocale: CloseDrawerForLocale = useCallback(settle => {
        const node = panel.current;
        if (!isOpen || !node || !getOpener || pending.current) {
            settle({ kind: "interrupted" });
            return () => {};
        }
        const job = { panel: node, settle, released: false, detached: false };
        pending.current = job;
        onClose();
        return () => { if (pending.current === job) pending.current = null; };
    }, [getOpener, isOpen, onClose, panel]);
    return { closeDrawerForLocale: getOpener ? closeDrawerForLocale : undefined, release, detached };
}

// Motion's onExitComplete schedules removal; this cleanup runs after the actual detach.
export function DrawerExitCommit({ panel, backdrop, onDetached }: {
    panel: RefObject<HTMLElement | null>;
    backdrop: RefObject<HTMLDivElement | null>;
    onDetached: (node: HTMLElement) => void;
}) {
    useEffect(() => {
        const node = panel.current;
        const overlay = backdrop.current;
        return () => {
            if (node && overlay && !node.isConnected && !overlay.isConnected) onDetached(node);
        };
    }, [panel, backdrop, onDetached]);
    return null;
}
