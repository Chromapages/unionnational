"use client";

import { createContext, type ReactNode } from "react";

// Undefined keeps normal site routing. Null means no destination is published.
export type AreaDestination = { href: string; directoryFallback: boolean };
export const AreaTranslation = createContext<AreaDestination | null | undefined>(undefined);

export function AreaLanguage({ alternate, children }: { alternate: AreaDestination | null; children: ReactNode }) {
    return <AreaTranslation.Provider value={alternate}>{children}</AreaTranslation.Provider>;
}
