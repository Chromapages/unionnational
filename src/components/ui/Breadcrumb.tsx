import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Breadcrumb(props: ComponentProps<"nav">) {
    return <nav data-slot="breadcrumb" {...props} />;
}

export function BreadcrumbList({ className, ...props }: ComponentProps<"ol">) {
    return <ol data-slot="breadcrumb-list" className={cn("m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0 text-sm leading-snug", className)} {...props} />;
}

export function BreadcrumbItem({ className, ...props }: ComponentProps<"li">) {
    return <li data-slot="breadcrumb-item" className={cn("inline-flex min-w-0 max-w-full items-center gap-2", className)} {...props} />;
}

export function BreadcrumbLink({ asChild, className, ...props }: ComponentProps<"a"> & { asChild?: boolean }) {
    const Component = asChild ? Slot : "a";
    return (
        <Component
            data-slot="breadcrumb-link"
            className={cn("inline-flex min-h-11 min-w-11 items-center gap-1 rounded-sm wrap-anywhere underline underline-offset-4 motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid", className)}
            {...props}
        />
    );
}

export function BreadcrumbPage({ className, ...props }: ComponentProps<"span">) {
    return <span data-slot="breadcrumb-page" aria-current="page" className={cn("min-w-0 wrap-anywhere font-semibold", className)} {...props} />;
}

export function BreadcrumbSeparator(props: ComponentProps<"span">) {
    return <span data-slot="breadcrumb-separator" aria-hidden="true" className="shrink-0" {...props}><ChevronRight className="size-3.5" /></span>;
}
