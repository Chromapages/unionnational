"use client";

import { createContext, type ReactNode } from "react";

// Undefined keeps normal site routing. Null means this area has no translation.
export const AreaTranslation = createContext<string | null | undefined>(undefined);

export function AreaLanguage({ alternate, children }: { alternate: string | null; children: ReactNode }) {
    return <AreaTranslation.Provider value={alternate}>{children}</AreaTranslation.Provider>;
}
