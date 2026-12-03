import { LucideIcon, ShieldCheck, Lock, Clock, Award } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";

interface TrustBadge {
    icon: LucideIcon;
    label: string;
}

export function TrustBadges({ className }: { className?: string }) {
    const t = useTranslations("ContactPage.TrustBadges");
    const badges: TrustBadge[] = [
        { icon: ShieldCheck, label: t("eaLicensed") },
        { icon: Lock, label: t("encryption") },
        { icon: Clock, label: t("avgResponse") },
        { icon: Award, label: t("irsRepresentation") },
    ];

    return (
        <div className={cn("flex flex-wrap gap-3 justify-center", className)}>
            {badges.map((badge, i) => (
                <Badge key={i} variant="inverse" className="gap-2 px-4 py-2 font-medium tracking-wide sm:text-sm">
                    <badge.icon className="size-4 text-gold-300" aria-hidden="true" />
                    <span>{badge.label}</span>
                </Badge>
            ))}
        </div>
    );
}
