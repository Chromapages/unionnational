"use client";

import { AreaTranslation, type AreaDestination } from "@/components/areas/AreaLanguage";
import { useContext, useCallback, useEffect, useRef, useTransition } from "react";
import { useLocale } from "next-intl";
import { getPathname, usePathname } from "@/i18n/navigation";
import { useContactDraftNavigation } from "@/components/contact/ContactDraftNavigation";

type SupportedLocale = "en" | "es";

const LANGUAGE_SYNC_CHANNEL = "language-sync";
const LANGUAGE_STORAGE_KEY = "union-national-locale";

function isSupportedLocale(value: unknown): value is SupportedLocale {
  return value === "en" || value === "es";
}

function setLocaleCookie(locale: SupportedLocale) {
  document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000; samesite=lax`;
}

function setDocumentLanguage(locale: SupportedLocale) {
  document.documentElement.lang = locale;
}

function parseStoredLocale(value: string | null): SupportedLocale | null {
  if (!value) return null;

  try {
    const parsed = JSON.parse(value) as { locale?: unknown };
    return isSupportedLocale(parsed.locale) ? parsed.locale : null;
  } catch {
    return null;
  }
}

export function buildLocaleNavigationHref(pathname: string, search = "", hash = "") {
  const normalizedSearch = search && !search.startsWith("?") ? `?${search}` : search;
  const normalizedHash = hash && !hash.startsWith("#") ? `#${hash}` : hash;
  return `${pathname}${normalizedSearch}${normalizedHash}`;
}

function replaceLocaleDocument(pathname: string, locale: SupportedLocale, translation?: AreaDestination | null) {
  // Changing the locale replaces the root layout. Its server-inserted styles
  // need the new document's CSP nonce, rather than the current document's nonce.
  const localizedPath = translation?.href ?? getPathname({ href: pathname, locale });
  window.location.replace(buildLocaleNavigationHref(localizedPath, window.location.search, translation?.directoryFallback ? "" : window.location.hash));
}

export function useSynchronizedLocale() {
  const locale = useLocale() as SupportedLocale;
  const pathname = usePathname();
  const translation = useContext(AreaTranslation);
  const getContactProtection = useContactDraftNavigation()?.getProtection;
  const localeRef = useRef<SupportedLocale>(locale);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    localeRef.current = locale;
    setDocumentLanguage(locale);
  }, [locale]);

  const applyLocale = useCallback(
    (nextLocale: SupportedLocale) => {
      if (translation === null) return;
      if (getContactProtection && (getContactProtection().kind !== "clear" || document.querySelector("dialog[open], [data-privacy-preferences-dialog]"))) return;
      setLocaleCookie(nextLocale);
      setDocumentLanguage(nextLocale);

      if (localeRef.current === nextLocale) {
        return;
      }

      startTransition(() => {
        replaceLocaleDocument(pathname, nextLocale, translation);
      });
    },
    [pathname, startTransition, getContactProtection, translation]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel(LANGUAGE_SYNC_CHANNEL);
      channelRef.current = channel;

      channel.onmessage = (event: MessageEvent<{ locale?: unknown }>) => {
        const nextLocale = event.data?.locale;
        if (isSupportedLocale(nextLocale)) {
          applyLocale(nextLocale);
        }
      };

      return () => {
        channel.close();
        channelRef.current = null;
      };
    }
  }, [applyLocale]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const browserWindow: Window = window;
    if ("BroadcastChannel" in browserWindow) {
      return;
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== LANGUAGE_STORAGE_KEY) return;

      const nextLocale = parseStoredLocale(event.newValue);
      if (nextLocale) {
        applyLocale(nextLocale);
      }
    };

    browserWindow.addEventListener("storage", handleStorage);
    return () => browserWindow.removeEventListener("storage", handleStorage);
  }, [applyLocale]);

  const syncLocale = useCallback(
    (nextLocale: SupportedLocale, mode: "shared" | "document-only" = "shared") => {
      if (translation === null) return;
      if (mode === "document-only") {
        replaceLocaleDocument(pathname, nextLocale, translation);
        return;
      }
      setLocaleCookie(nextLocale);
      setDocumentLanguage(nextLocale);

      startTransition(() => {
        replaceLocaleDocument(pathname, nextLocale, translation);
      });

      if (typeof window !== "undefined") {
        if (channelRef.current) {
          channelRef.current.postMessage({ locale: nextLocale });
        }

        try {
          window.localStorage.setItem(
            LANGUAGE_STORAGE_KEY,
            JSON.stringify({ locale: nextLocale, updatedAt: Date.now() })
          );
        } catch {
          // Ignore storage write failures and continue with in-tab navigation.
        }
      }
    },
    [pathname, startTransition, translation]
  );

  return {
    locale,
    isPending,
    syncLocale,
    unavailable: translation === null,
    directoryFallback: translation?.directoryFallback,
  };
}
