"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { MetaClientConfig } from "@/lib/analytics/meta-config";
import { getMetaExpansionGrant, subscribeMetaConsent } from "@/lib/analytics/meta-consent";
import { isMetaContactPath, isMetaPublicBook } from "@/lib/analytics/meta-page-policy";
import { META_ADD_TO_CART, sendMetaImage } from "@/lib/analytics/meta-browser-events";
import { trackMetaBookAdded, trackMetaOfficeClick } from "./MetaPixel";

export function MetaPublicInteractions({ config, path, cart }: {
    config: MetaClientConfig; path: string; cart: boolean;
}) {
    const grant = useSyncExternalStore(subscribeMetaConsent, getMetaExpansionGrant, () => null);
    const viewed = useRef(false);
    useEffect(() => {
        const allowed = () => Boolean(grant && grant === getMetaExpansionGrant()
            && window.location.origin === config.origin && window.location.pathname === path);
        if (!allowed()) return;
        const book = /^\/(?:en|es)\/shop\/([a-z0-9-]+)$/.exec(path)?.[1];
        if (config.bookViews && book && isMetaPublicBook(book) && !viewed.current) {
            viewed.current = true;
            sendMetaImage(config.pixelId, config.origin + path, { name: "ViewContent", book });
        }
        function added(event: Event) {
            const slug = (event as CustomEvent<unknown>).detail;
            if (allowed() && typeof slug === "string" && isMetaPublicBook(slug)) {
                trackMetaBookAdded(config.pixelId, path, slug);
            }
        }
        function clicked(event: MouseEvent) {
            if (!event.isTrusted || event.defaultPrevented || !allowed() || !(event.target instanceof Element)) return;
            const link = event.target.closest<HTMLAnchorElement>("a[data-meta-office-link], [data-meta-office-links] a");
            if (link?.protocol === "tel:" || link?.protocol === "mailto:") {
                trackMetaOfficeClick(config.pixelId, path, link.protocol === "tel:" ? "PhoneLinkClick" : "EmailLinkClick");
            }
        }
        if (config.bookCart && cart) window.addEventListener(META_ADD_TO_CART, added);
        if (config.contactClicks && isMetaContactPath(path)) document.addEventListener("click", clicked);
        return () => {
            window.removeEventListener(META_ADD_TO_CART, added);
            document.removeEventListener("click", clicked);
        };
    }, [config, path, grant, cart]);
    return null;
}
