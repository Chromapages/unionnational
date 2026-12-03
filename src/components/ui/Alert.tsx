import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
    "relative grid w-full min-w-0 grid-cols-[0_minmax(0,1fr)] items-start gap-y-1 rounded-xl border px-4 py-3 text-sm has-[>svg]:grid-cols-[1rem_minmax(0,1fr)] has-[>svg]:gap-x-2.5 [&>svg]:size-4 [&>svg]:translate-y-0.5",
    {
        variants: {
            variant: {
                default: "border-brand-100 bg-brand-50 text-brand-950",
                warning: "border-amber-200 bg-amber-50 text-amber-950",
                destructive: "border-rose-200 bg-rose-50 text-rose-950",
            },
        },
        defaultVariants: { variant: "default" },
    },
);

export function Alert({ className, variant, ...props }: ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
    return <div data-slot="alert" role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

export function AlertTitle({ className, ...props }: ComponentProps<"div">) {
    return <div data-slot="alert-title" className={cn("col-start-2 min-w-0 font-semibold wrap-break-word", className)} {...props} />;
}

export function AlertDescription({ className, ...props }: ComponentProps<"div">) {
    return <div data-slot="alert-description" className={cn("col-start-2 min-w-0 leading-relaxed wrap-break-word", className)} {...props} />;
}
