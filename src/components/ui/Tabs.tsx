"use client";

import type { ComponentProps } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export function Tabs(props: ComponentProps<typeof TabsPrimitive.Root>) {
    return <TabsPrimitive.Root data-slot="tabs" {...props} />;
}

export function TabsList(props: ComponentProps<typeof TabsPrimitive.List>) {
    return <TabsPrimitive.List data-slot="tabs-list" {...props} />;
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
    return <TabsPrimitive.Trigger
        data-slot="tabs-trigger"
        className={cn("group min-h-11 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900 disabled:pointer-events-none disabled:opacity-50", className)}
        {...props}
    />;
}

export function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
    return <TabsPrimitive.Content
        data-slot="tabs-content"
        className={cn("focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900", className)}
        {...props}
    />;
}
