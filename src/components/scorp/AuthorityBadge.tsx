// src/components/SCorp/AuthorityBadge.tsx
import { Award, BadgeCheck, BriefcaseBusiness, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

const badges = [
    { label: "IRS Enrolled Agent", icon: ShieldCheck },
    { label: "LUTCF", icon: BadgeCheck },
    { label: "FSCP", icon: Award },
    { label: "20+ Years", icon: BriefcaseBusiness },
];

export function AuthorityBadge() {
    return (
        <div className="flex flex-wrap gap-3">
            {badges.map((badge) => {
                const Icon = badge.icon;

                return (
                    <Badge key={badge.label} variant="outline" className="gap-2 rounded-xl px-4 py-3 text-sm">
                        <Icon className="h-4 w-4 text-gold-600" aria-hidden="true" />
                        {badge.label}
                    </Badge>
                );
            })}
        </div>
    );
}
