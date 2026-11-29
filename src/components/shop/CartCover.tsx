"use client";

import { useState } from "react";
import Image from "next/image";
import { BookOpen } from "lucide-react";

function coverSource(image: string) {
    const source = image.trim();
    if (/^\/(?!\/)[^\\]+$/.test(source)) return source;
    try {
        const url = new URL(source);
        const project = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "p1x9y3wz";
        if (url.origin === "https://cdn.sanity.io" && !url.username && !url.password && url.pathname.startsWith(`/images/${project}/`)) return url.href;
    } catch { /* Stale persisted URL. */ }
    return null;
}

export function CartCover({ image, sizes }: { image: string; sizes: string }) {
    const src = coverSource(image);
    const [failedSource, setFailedSource] = useState<string>();
    return src && failedSource !== src
        ? <Image src={src} alt="" fill sizes={sizes} className="object-contain p-1" onError={() => setFailedSource(src)} />
        : <BookOpen data-cart-cover-fallback aria-hidden="true" className="absolute inset-0 m-auto size-7 text-brand-500" />;
}
