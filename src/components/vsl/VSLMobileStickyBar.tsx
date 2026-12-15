import { useTranslations } from "next-intl";
import { Phone } from "lucide-react";
import { isGenericApplication } from "@/lib/application-link";
import { safeHref } from "@/lib/security/content-urls";

interface VSLMobileStickyBarProps {
  ctaText: string;
  ctaUrl: string;
}

export function VSLMobileStickyBar({ ctaText, ctaUrl }: VSLMobileStickyBarProps) {
  const t = useTranslations("VSL.hero");
  return (
    <div className="fixed inset-x-0 bottom-0 z-[200] border-t border-white/10 bg-[#050A14]/90 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden translate-z-0">
      <div className="mx-auto flex max-w-3xl items-center gap-3">
        <a
          href="tel:+13854255410"
          className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white active:scale-95 transition-transform"
          aria-label={t("callLabel")}
        >
          <Phone className="h-5 w-5" />
        </a>
        <a
          href={safeHref(ctaUrl) || "/contact"}
          referrerPolicy={isGenericApplication(ctaUrl) ? "no-referrer" : undefined}
          className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white inline-flex min-h-12 text-center py-2 w-full items-center justify-center rounded-xl bg-emerald-500 px-4 text-[13px] font-black text-black shadow-[0_0_20px_rgba(34,197,94,0.2)] active:scale-95 transition-transform uppercase tracking-wider"
        >
          {ctaText}
        </a>
      </div>
    </div>
  );
}
