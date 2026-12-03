import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { buttonVariants } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export function Pagination({ className, ...props }: ComponentProps<"nav">) {
    return <nav data-slot="pagination" className={cn("mx-auto flex w-full justify-center", className)} {...props} />;
}

export function PaginationContent({ className, ...props }: ComponentProps<"ul">) {
    return <ul data-slot="pagination-content" className={cn("m-0 flex list-none items-center gap-2 p-0", className)} {...props} />;
}

export function PaginationItem(props: ComponentProps<"li">) {
    return <li data-slot="pagination-item" {...props} />;
}

export function PaginationLink({ asChild, isActive, className, ...props }: ComponentProps<"a"> & { asChild?: boolean; isActive?: boolean }) {
    const Component = asChild ? Slot : "a";
    return (
        <Component
            {...props}
            aria-current={isActive ? "page" : undefined}
            data-slot="pagination-link"
            data-active={isActive}
            className={cn(
                buttonVariants({ variant: isActive ? "outline" : "ghost", size: "icon" }),
                "font-sans text-sm tabular-nums focus-visible:outline-offset-2 focus-visible:outline-solid",
                isActive && "border-brand-900 bg-brand-900 text-white hover:border-brand-900 hover:bg-brand-900",
                className,
            )}
        />
    );
}
