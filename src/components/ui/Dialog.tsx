"use client";

import { useRef, type ComponentProps } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

type DialogContentProps = ComponentProps<typeof DialogPrimitive.Content> & {
    overlayClassName?: string;
    layerClassName?: string;
    /** Use a CSS backdrop when the caller provides its own scroll lock. */
    staticOverlay?: boolean;
};

export function DialogContent({ className, overlayClassName, layerClassName, staticOverlay, children, onOpenAutoFocus, onCloseAutoFocus, ...props }: DialogContentProps) {
    const opener = useRef<HTMLElement | null>(null);
    const overlay = cn("pointer-events-auto absolute inset-0 bg-black/60", overlayClassName);

    return (
        <DialogPrimitive.Portal>
            <div className={cn("pointer-events-none fixed inset-0 z-[1300] flex items-center justify-center p-4", layerClassName)}>
                {staticOverlay
                    ? <div data-slot="dialog-overlay" className={overlay} aria-hidden="true" />
                    : <DialogPrimitive.Overlay data-slot="dialog-overlay" className={overlay} />}
                <DialogPrimitive.Content
                    data-slot="dialog-content"
                    aria-modal="true"
                    className={cn("pointer-events-auto relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-brand-900 shadow-xl", className)}
                    onOpenAutoFocus={event => {
                        opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                        onOpenAutoFocus?.(event);
                    }}
                    onCloseAutoFocus={event => {
                        onCloseAutoFocus?.(event);
                        if (!event.defaultPrevented && opener.current?.isConnected && opener.current !== document.body) {
                            event.preventDefault();
                            opener.current.focus({ preventScroll: true });
                        }
                    }}
                    {...props}
                >
                    {children}
                </DialogPrimitive.Content>
            </div>
        </DialogPrimitive.Portal>
    );
}
