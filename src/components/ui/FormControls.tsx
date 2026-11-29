import type { ComponentProps } from "react";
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

function NativeSelect({ className, unstyled, ...props }: NativeFieldProps<"select">) {
    return <select data-slot="native-select" className={unstyled ? className : cn(fieldClass, className)} {...props} />;
}

export { Input, NativeSelect, Textarea };
