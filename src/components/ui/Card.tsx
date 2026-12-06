import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

type CardProps = ComponentProps<"div"> & {
    asChild?: boolean;
    /** Preserve surfaces that intentionally have no default border or fill. */
    unstyled?: boolean;
};

// shadcn Card uses UNT's paper surface. The card owner sets padding and layout.
export function Card({ asChild = false, unstyled = false, className, ...props }: CardProps) {
    const Component = asChild ? Slot : "div";

    return <Component
        {...props}
        data-slot="card"
        className={unstyled ? className : cn("rounded-xl border border-slate-200 bg-white", className)}
    />;
}
