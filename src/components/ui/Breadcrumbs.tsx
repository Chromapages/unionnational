import { useTranslations } from "next-intl";
import { Home } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Breadcrumb, BreadcrumbItem as BreadcrumbListItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/Breadcrumb";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  variant?: "light" | "dark";
  includeHome?: boolean;
  className?: string;
}

export const Breadcrumbs = ({ items, variant = "light", includeHome = true, className }: BreadcrumbsProps) => {
  const t = useTranslations("Header");
  const isDark = variant === "dark";
  const linkTone = isDark ? "hover:text-white focus-visible:outline-gold-300" : "hover:text-brand-950 focus-visible:outline-brand-900";

  if (!includeHome && items.length === 0) return null;

  return (
    <Breadcrumb aria-label={t("breadcrumbNavigationAria")} className={cn("font-medium", isDark ? "text-white/85" : "text-slate-700", className)}>
      <BreadcrumbList>
        {includeHome && (
          <BreadcrumbListItem>
            <BreadcrumbLink asChild className={linkTone}>
              <Link href="/">
                <Home className="size-3.5 shrink-0" aria-hidden="true" />
                {t("home")}
              </Link>
            </BreadcrumbLink>
          </BreadcrumbListItem>
        )}
        {items.map((item, index) => (
          <BreadcrumbListItem key={item.href}>
            {(includeHome || index > 0) && <BreadcrumbSeparator />}
            {index === items.length - 1 ? (
              <BreadcrumbPage className={isDark ? "text-white" : "text-brand-950"}>{item.label}</BreadcrumbPage>
            ) : (
              <BreadcrumbLink asChild className={linkTone}>
                <Link href={item.href}>{item.label}</Link>
              </BreadcrumbLink>
            )}
          </BreadcrumbListItem>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
};
