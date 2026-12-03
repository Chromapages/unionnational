"use client";

import type { ComponentProps } from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/utils";

export function TooltipProvider({ delayDuration = 350, ...props }: ComponentProps<typeof TooltipPrimitive.Provider>) {
    return <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />;
}

export const Tooltip = TooltipPrimitive.Root;

export function TooltipTrigger(props: ComponentProps<typeof TooltipPrimitive.Trigger>) {
    return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}

export function TooltipContent({ className, sideOffset = 8, collisionPadding = 12, children, ...props }: ComponentProps<typeof TooltipPrimitive.Content>) {
    return (
        <TooltipPrimitive.Portal>
            <TooltipPrimitive.Content
                data-slot="tooltip-content"
                sideOffset={sideOffset}
                collisionPadding={collisionPadding}
                className={cn("z-[1320] max-w-[min(18rem,var(--radix-tooltip-content-available-width))] rounded-md bg-brand-900 px-3 py-2 text-sm leading-snug text-white shadow-lg", className)}
                {...props}
            >
                {children}
                <TooltipPrimitive.Arrow className="fill-brand-900" />
            </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
    );
}
