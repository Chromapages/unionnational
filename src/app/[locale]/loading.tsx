import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  const t = useTranslations("Common");

  return (
    <div className="w-full flex justify-center py-20 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-7xl space-y-8">
        <span role="status" className="sr-only">{t("loading")}</span>
        <Skeleton className="h-12 w-1/3 rounded-lg" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-5/6" />
        </div>
      </div>
    </div>
  );
}
