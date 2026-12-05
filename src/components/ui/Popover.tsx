"use client";

import type { ComponentProps } from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";

export const Popover = PopoverPrimitive.Root;

export function PopoverTrigger(props: ComponentProps<typeof PopoverPrimitive.Trigger>) {
    return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

type PopoverContentProps = ComponentProps<typeof PopoverPrimitive.Content> & {
    portal?: boolean;
};

export function PopoverContent({ className, align = "center", sideOffset = 8, collisionPadding = 12, portal = true, children, ...props }: PopoverContentProps) {
    const content = (
        <PopoverPrimitive.Content
            data-slot="popover-content"
            align={align}
            sideOffset={sideOffset}
            collisionPadding={collisionPadding}
            className={cn("z-50 w-72 max-w-[var(--radix-popover-content-available-width)] rounded-lg border border-brand-100 bg-white p-3 text-brand-950 shadow-lg", className)}
            {...props}
        >
            <div className="contents" onKeyDown={event => {
                // Preserve normal Tab traversal instead of looping inside a nonmodal picker.
                if (event.key === "Tab" && !event.altKey && !event.ctrlKey && !event.metaKey) event.stopPropagation();
            }}>
                {children}
            </div>
        </PopoverPrimitive.Content>
    );
    return portal ? <PopoverPrimitive.Portal>{content}</PopoverPrimitive.Portal> : content;
}
