import type { ComponentProps } from "react";
import { Loader2Icon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Spinner({ className, ...props }: ComponentProps<"svg">) {
    return (
        <Loader2Icon
            {...props}
            data-slot="spinner"
            aria-hidden="true"
            focusable="false"
            className={cn("size-4 shrink-0 motion-safe:animate-spin", className)}
        />
    );
}
