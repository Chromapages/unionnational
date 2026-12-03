import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// shadcn/ui New York Button, styled with UNT's existing Tailwind tokens.
const buttonVariants = cva(
    "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-md text-center font-heading font-bold motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900 disabled:pointer-events-none disabled:opacity-50",
    {
        variants: {
            variant: {
                default: "border border-brand-900 bg-brand-900 text-white shadow-lg shadow-brand-900/20 hover:bg-gold-500 hover:text-brand-900",
                accent: "bg-gold-500 text-brand-950 hover:bg-gold-400",
                outline: "border border-slate-600 bg-white text-brand-900 hover:border-gold-700 hover:bg-gold-50",
                ghost: "text-brand-900 hover:bg-brand-50",
                destructive: "bg-feedback-error text-white hover:bg-red-800",
                link: "text-brand-900 underline underline-offset-4 hover:bg-brand-50",
            },
            size: {
                default: "px-5 py-2.5 text-sm",
                sm: "px-3 py-2 text-sm",
                lg: "px-8 py-3.5 text-sm",
                icon: "size-11 shrink-0",
            },
        },
        defaultVariants: { variant: "default", size: "default" },
    },
);

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Keep the styling of an existing, locally designed control. */
    unstyled?: boolean;
};

function Button({ className, variant, size, asChild = false, unstyled = false, type, ...props }: ButtonProps) {
    const Component = asChild ? Slot : "button";

    return <Component
        {...props}
        type={asChild ? undefined : type ?? "button"}
        data-slot="button"
        className={unstyled ? className : cn(buttonVariants({ variant, size }), className)}
    />;
}

export { Button, buttonVariants };
