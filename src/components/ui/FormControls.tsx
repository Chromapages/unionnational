import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type NativeFieldProps<Tag extends "input" | "textarea" | "select"> = ComponentProps<Tag> & {
    /** Preserve a specialized field's existing layout and style. */
    unstyled?: boolean;
};

// shadcn field controls adapted to the site's forest palette and native widgets.
const fieldClass = "min-h-12 w-full min-w-0 rounded-lg border border-slate-600 bg-white px-4 py-3 text-base text-brand-900 placeholder:text-slate-600 placeholder:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 aria-invalid:border-rose-700 disabled:cursor-not-allowed motion-safe:transition-colors";

function Input({ className, unstyled, ...props }: NativeFieldProps<"input">) {
    return <input data-slot="input" className={unstyled ? className : cn(fieldClass, className)} {...props} />;
}

function Textarea({ className, unstyled, ...props }: NativeFieldProps<"textarea">) {
    return <textarea data-slot="textarea" className={unstyled ? className : cn(fieldClass, "resize-y", className)} {...props} />;
}

type NativeSelectProps = NativeFieldProps<"select"> & {
    wrapperClassName?: string;
    iconClassName?: string;
};

function NativeSelect({ className, unstyled, wrapperClassName, iconClassName, ...props }: NativeSelectProps) {
    return (
        <span data-slot="native-select-wrapper" className={cn("relative block w-full min-w-0 has-[select:disabled]:opacity-60", wrapperClassName)}>
            <select
                data-slot="native-select"
                className={cn(
                    "min-h-11 w-full min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-brand-900 disabled:cursor-not-allowed",
                    !unstyled && fieldClass,
                    className,
                    "appearance-none pr-10 forced-colors:appearance-auto",
                )}
                {...props}
            />
            <ChevronDown
                data-slot="native-select-icon"
                aria-hidden="true"
                className={cn("pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-brand-700 forced-colors:hidden", iconClassName)}
            />
        </span>
    );
}

export { Input, NativeSelect, Textarea };
