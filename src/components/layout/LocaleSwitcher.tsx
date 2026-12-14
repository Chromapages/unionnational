"use client";

import { useRef, useState } from "react";
import { ChevronDown, Globe2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useSynchronizedLocale } from "@/i18n/use-synchronized-locale";
import { useContactDraftNavigation, type CloseDrawerForLocale } from "@/components/contact/ContactDraftNavigation";
import { Button } from "@/components/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";

type LocaleSwitcherProps = {
  className?: string;
  dock?: boolean;
  mobileDrawer?: boolean;
  onLocaleChange?: () => void;
  closeDrawerForLocale?: CloseDrawerForLocale;
};

export function LocaleSwitcher({ className, dock = false, mobileDrawer = false, onLocaleChange, closeDrawerForLocale }: LocaleSwitcherProps) {
  const t = useTranslations("Header");
  const { locale, isPending, syncLocale, unavailable, directoryFallback } = useSynchronizedLocale();
  const contactNavigation = useContactDraftNavigation();
  const [isOpen, setIsOpen] = useState(false);
  const changingLocale = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const nextLocale = locale === "es" ? "en" : "es";
  const directoryLabel = nextLocale === "es" ? "Español · Áreas de servicio" : "English · Service areas";
  const targetLabel = directoryFallback ? directoryLabel : nextLocale === "es" ? t("switchToSpanish") : t("switchToEnglish");

  function requestLocale(next: typeof locale) {
    if (next === locale || isPending) return;
    if (contactNavigation && contactNavigation.getProtection().kind !== "clear") {
      contactNavigation.requestLocale({
        nextLocale: next,
        source: mobileDrawer ? "mobile-drawer" : dock && onLocaleChange ? "tablet-drawer" : "dock",
        getOpener: () => triggerRef.current,
        closeDrawerForLocale,
        resume: () => syncLocale(next, "document-only"),
      });
      return;
    }
    onLocaleChange?.();
    syncLocale(next);
  }

  if (unavailable) return null;

  if (dock && !mobileDrawer) {
    return (
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm"
            ref={triggerRef}
            aria-label={`${t("language")}: ${locale.toUpperCase()}`}
            disabled={isPending}
            className={cn("strategy-locale-button gap-1.5 px-2.5 py-1.5 font-sans font-medium text-white/90 hover:bg-transparent hover:text-white disabled:pointer-events-auto disabled:cursor-wait disabled:opacity-60 focus-visible:outline-offset-2 focus-visible:outline-gold-300", className)}
          >
            <Globe2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-medium tracking-wide">{locale.toUpperCase()}</span>
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", isOpen && "rotate-180")} aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          portal={false}
          align={closeDrawerForLocale ? "center" : "end"}
          aria-label={t("language")}
          className={cn("rounded-xl border-gold-600/60 bg-brand-900 p-1.5 text-white shadow-xl", directoryFallback ? "w-56" : "w-36")}
          onCloseAutoFocus={(event) => {
            // A locale transition or the Contact warning owns focus after a changed choice.
            if (changingLocale.current) event.preventDefault();
            changingLocale.current = false;
          }}
        >
          {(["en", "es"] as const).map((option) => (
            <Button unstyled
              key={option}
              type="button"
              lang={option}
              aria-pressed={locale === option}
              onClick={() => {
                changingLocale.current = option !== locale;
                setIsOpen(false);
                requestLocale(option);
              }}
              className={cn("flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-300", locale === option && "bg-gold-500/15 text-gold-200")}
            >
              {directoryFallback && option === nextLocale ? directoryLabel : option === "en" ? "English" : "Español"}
            </Button>
          ))}
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Button unstyled
      type="button"
      ref={triggerRef}
      onClick={() => requestLocale(nextLocale)}
      disabled={isPending}
      aria-label={`${locale.toUpperCase()} — ${targetLabel}`}
      className={cn(
        "group inline-flex items-center border transition-all duration-200 disabled:cursor-wait disabled:opacity-60",
        mobileDrawer
          ? "w-full justify-between border-gold-400/20 bg-white/5 px-4 py-3 text-left text-white hover:bg-gold-500/10 rounded-xl"
          : "border-white/15 bg-white/5 rounded-md px-3 py-1.5 text-white hover:border-gold-400/40 hover:bg-white/10",
        className
      )}
    >
      {directoryFallback ? (
        <span lang={nextLocale} className="text-sm font-medium text-gold-300">{directoryLabel}</span>
      ) : mobileDrawer ? (
        <>
          <span className="text-sm font-medium text-slate-100">
            {locale === "en" ? "English" : "Español"}
          </span>
          <span className="text-xs font-semibold uppercase tracking-widest text-gold-400">
            {nextLocale.toUpperCase()}
          </span>
        </>
      ) : (
        <span className="font-body text-xs font-bold uppercase tracking-widest text-slate-200 group-hover:text-white transition-colors">
          {locale.toUpperCase()}
        </span>
      )}
    </Button>
  );
}
