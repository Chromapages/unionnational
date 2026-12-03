import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type TableProps = ComponentProps<"table"> & { containerProps?: ComponentProps<"div"> };

export function Table({ className, containerProps, ...props }: TableProps) {
    const { className: containerClassName, ...containerAttributes } = containerProps ?? {};
    return (
        <div
            data-slot="table-container"
            className={cn("relative w-full min-w-0 overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-brand-900", containerClassName)}
            {...containerAttributes}
        >
            <table data-slot="table" className={cn("w-full caption-bottom border-collapse text-sm", className)} {...props} />
        </div>
    );
}

export function TableHeader(props: ComponentProps<"thead">) {
    return <thead data-slot="table-header" {...props} />;
}

export function TableBody({ className, ...props }: ComponentProps<"tbody">) {
    return <tbody data-slot="table-body" className={cn("[&>tr:last-child]:border-b-0", className)} {...props} />;
}

export function TableRow({ className, ...props }: ComponentProps<"tr">) {
    return <tr data-slot="table-row" className={cn("border-b border-brand-100", className)} {...props} />;
}

export function TableHead({ className, ...props }: ComponentProps<"th">) {
    return <th data-slot="table-head" className={cn("px-4 py-3 text-start align-middle font-semibold wrap-anywhere", className)} {...props} />;
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
    return <td data-slot="table-cell" className={cn("px-4 py-3 align-middle wrap-anywhere", className)} {...props} />;
}

export function TableCaption({ className, ...props }: ComponentProps<"caption">) {
    return <caption data-slot="table-caption" className={cn("mt-4 text-sm text-slate-700", className)} {...props} />;
}
