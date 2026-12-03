"use client";

import type { ComponentProps } from "react";
import * as ToastPrimitive from "@radix-ui/react-toast";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const ToastProvider = ToastPrimitive.Provider;

export function ToastViewport({ className, ...props }: ComponentProps<typeof ToastPrimitive.Viewport>) {
    return <ToastPrimitive.Viewport data-slot="toast-viewport" className={cn("pointer-events-none fixed inset-x-4 bottom-4 z-40 m-0 flex list-none flex-col gap-2 p-0 sm:left-auto sm:w-96", className)} {...props} />;
}

export function Toast({ className, ...props }: ComponentProps<typeof ToastPrimitive.Root>) {
    return <ToastPrimitive.Root data-slot="toast" className={cn(
        "pointer-events-auto grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-brand-100 bg-white py-2 pe-2 ps-4 text-brand-950 shadow-lg",
        "data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=end]:translate-x-[var(--radix-toast-swipe-end-x)] motion-safe:data-[swipe=cancel]:transition-transform motion-safe:data-[state=open]:animate-[sheet-fade-in_160ms_ease-out_both]",
        className,
    )} {...props} />;
}

export function ToastTitle({ className, ...props }: ComponentProps<typeof ToastPrimitive.Title>) {
    return <ToastPrimitive.Title data-slot="toast-title" className={cn("text-sm font-semibold", className)} {...props} />;
}

export function ToastDescription({ className, ...props }: ComponentProps<typeof ToastPrimitive.Description>) {
    return <ToastPrimitive.Description data-slot="toast-description" className={cn("wrap-anywhere text-sm leading-snug text-slate-700", className)} {...props} />;
}

export function ToastClose({ className, ...props }: ComponentProps<typeof ToastPrimitive.Close>) {
    return <ToastPrimitive.Close data-slot="toast-close" className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-md text-brand-900 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900", className)} {...props}>
        <X className="size-4" aria-hidden="true" />
    </ToastPrimitive.Close>;
}
