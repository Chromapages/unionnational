"use client";

import { useEffect, type ComponentProps } from "react";
import * as SheetPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";

export const Sheet = SheetPrimitive.Root;
export const SheetClose = SheetPrimitive.Close;
export const SheetTitle = SheetPrimitive.Title;
export const SheetDescription = SheetPrimitive.Description;

type PanelProps = ComponentProps<typeof SheetPrimitive.Content>;

function SheetPanel({ className, ...props }: PanelProps) {
    return <SheetPrimitive.Content data-slot="sheet-content" className={cn("fixed flex flex-col", className)} {...props} />;
}

export function SheetContent({ className, ...props }: PanelProps) {
    return (
        <SheetPrimitive.Portal>
            <SheetPrimitive.Overlay data-slot="sheet-overlay" aria-hidden="true" className="fixed inset-0 z-[1300] bg-black/40 backdrop-blur-sm motion-safe:data-[state=open]:animate-[sheet-fade-in_220ms_ease-out_both] motion-safe:data-[state=closed]:animate-[sheet-fade-out_200ms_ease-in_both]" />
            <SheetPanel aria-modal="true" className={cn("inset-y-0 right-0 z-[1310] w-full bg-white shadow-2xl motion-safe:data-[state=open]:animate-[sheet-slide-in_220ms_ease-out_both] motion-safe:data-[state=closed]:animate-[sheet-slide-out_200ms_ease-in_both]", className)} {...props} />
        </SheetPrimitive.Portal>
    );
}

const preventDefault = (event: Event) => event.preventDefault();

export function NavigationSheetPanel(props: PanelProps) {
    useEffect(() => {
        // Radix listens on document capture. A native top-layer dialog still owns Escape during a retained exit.
        function letNativeDialogCancel(event: KeyboardEvent) {
            if (event.key === "Escape" && event.target instanceof Element && event.target.closest("dialog[open]")) {
                event.stopPropagation();
            }
        }
        window.addEventListener("keydown", letNativeDialogCancel, true);
        return () => window.removeEventListener("keydown", letNativeDialogCancel, true);
    }, []);

    // The navigation owner scopes modal focus to the panel plus the tablet header and releases it before detachment.
    return <SheetPanel forceMount onOpenAutoFocus={preventDefault} onCloseAutoFocus={preventDefault} onInteractOutside={preventDefault} {...props} />;
}
