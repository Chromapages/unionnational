import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
    "inline-flex w-fit min-w-0 max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-start text-xs font-semibold leading-snug whitespace-normal wrap-anywhere [&>svg]:size-3.5 [&>svg]:shrink-0",
    {
        variants: {
            variant: {
                secondary: "border-brand-100 bg-brand-50 text-brand-950",
                outline: "border-brand-100 bg-white text-brand-900",
                inverse: "border-white/20 bg-brand-900 text-white",
                accent: "border-gold-200 bg-gold-50 text-gold-900",
                success: "border-emerald-200 bg-emerald-50 text-emerald-900",
                warning: "border-amber-200 bg-amber-50 text-amber-950",
                destructive: "border-rose-200 bg-rose-50 text-rose-950",
            },
        },
        defaultVariants: { variant: "secondary" },
    },
);

export function Badge({ asChild = false, variant = "secondary", className, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
    const Component = asChild ? Slot : "span";
    return <Component data-slot="badge" data-variant={variant} className={cn(badgeVariants({ variant }), className)} {...props} />;
}
