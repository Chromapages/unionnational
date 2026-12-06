"use client";

import type { ComponentProps } from "react";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { cn } from "@/lib/utils";

export function Accordion(props: ComponentProps<typeof AccordionPrimitive.Root>) {
    return <AccordionPrimitive.Root data-slot="accordion" {...props} />;
}

export function AccordionItem(props: ComponentProps<typeof AccordionPrimitive.Item>) {
    return <AccordionPrimitive.Item data-slot="accordion-item" {...props} />;
}

export function AccordionTrigger({ className, headingLevel = 3, ...props }: ComponentProps<typeof AccordionPrimitive.Trigger> & { headingLevel?: 3 | 4 }) {
    const Heading = headingLevel === 4 ? "h4" : "h3";
    return (
        <AccordionPrimitive.Header asChild>
            <Heading><AccordionPrimitive.Trigger
                data-slot="accordion-trigger"
                className={cn("group w-full min-h-11 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700", className)}
                {...props}
            /></Heading>
        </AccordionPrimitive.Header>
    );
}

export function AccordionContent({ className, animated, ...props }: ComponentProps<typeof AccordionPrimitive.Content> & { animated?: boolean }) {
    return <AccordionPrimitive.Content
        data-slot="accordion-content"
        className={cn("data-[state=closed]:hidden", animated && "motion-safe:overflow-hidden motion-safe:data-[state=open]:animate-[accordion-reveal_240ms_ease-out]", className)}
        {...props}
    />;
}
