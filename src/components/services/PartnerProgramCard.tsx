"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import { applicationUrl, applicationLabel } from "@/lib/application-link";
import { ArrowRight, Check } from "lucide-react";
import * as Icons from "lucide-react";
import { AnimatedStat } from "@/components/ui/AnimatedStat";
import { cn } from "@/lib/utils";
import { safeHref } from "@/lib/security/content-urls";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

// Dynamic Icon Component
const DynamicIcon = ({ name, className }: { name: string; className?: string }) => {
    // @ts-expect-error - Icons access dynamically
    const Icon = Icons[name] || Icons.Briefcase;
    return <Icon className={className} />;
};

interface Stat {
    value: number; // Numeric value for animation
    label: string;
    prefix?: string;
    suffix?: string;
}

interface PartnerProgramCardProps {
    title: string;
    description: string;
    icon: string;
    // Removed unused accentColor prop
    colorTheme: 'emerald' | 'orange'; 
    stats: Stat[];
    features: string[];
    ctaUrl: string;
    backgroundImage?: string;
    isFeatured?: boolean;
}

export function PartnerProgramCard({
    title,
    description,
    icon,
    colorTheme,
    stats,
    features,
    ctaUrl,
    backgroundImage,
    isFeatured = false,
}: PartnerProgramCardProps) {
    
    const locale = useLocale();
    // Theme configurations
    const theme = {
        emerald: {
            bg: "bg-emerald-500",
            text: "text-emerald-400",
            border: "border-emerald-500/20",
            hoverBorder: "hover:border-emerald-500/50",
            badgeDot: "bg-emerald-400",
            iconGradient: "from-emerald-400 to-emerald-600",
            shadow: "shadow-emerald-500/20",
            buttonBg: "bg-emerald-500/10",
            buttonText: "text-emerald-400",
            buttonHoverBg: "group-hover:bg-emerald-500",
            hoverShadow: "hover:shadow-emerald-500/10",
        },
        orange: {
            bg: "bg-orange-500",
            text: "text-orange-400",
            border: "border-orange-500/20",
            hoverBorder: "hover:border-orange-500/50",
            badgeDot: "bg-orange-400",
            iconGradient: "from-orange-400 to-orange-600",
            shadow: "shadow-orange-500/20",
            buttonBg: "bg-orange-500/10",
            buttonText: "text-orange-400",
            buttonHoverBg: "group-hover:bg-orange-500",
            hoverShadow: "hover:shadow-orange-500/10",
        }
    }[colorTheme];

    return (
        <div className="group h-full">
            <Card className={cn(
                "relative h-full rounded-[2.5rem] bg-brand-900 p-8 sm:p-10 border overflow-hidden transition-all duration-500 flex flex-col group-hover:-translate-y-1 hover:shadow-2xl",
                theme.border,
                theme.hoverBorder,
                theme.hoverShadow
            )}>
                {/* Background Image & Overlay */}
                {backgroundImage && (
                    <>
                        <div 
                            className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-20 mix-blend-overlay transition-transform duration-700 group-hover:scale-105"
                            style={{ backgroundImage: `url(${backgroundImage})` }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-br from-brand-900 via-brand-900/95 to-brand-900/80" />
                    </>
                )}

                <div className="relative z-10 flex flex-grow flex-col">
                    <div className="mb-8 flex flex-wrap items-start justify-between gap-2">
                        <Badge variant="inverse" className={cn("border-current px-3 py-1 font-bold uppercase tracking-wider", theme.text)}>
                            <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full motion-safe:animate-pulse", theme.badgeDot)} />
                            For {colorTheme === 'emerald' ? 'Construction Firms' : 'Restaurants'}
                        </Badge>
                        {isFeatured && <Badge variant="accent" className="border-gold-500 bg-gold-500 px-3 py-1 font-bold uppercase tracking-wider text-brand-950">Featured</Badge>}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-6 mb-6">
                        <div className={cn(
                            "w-16 h-16 rounded-2xl bg-gradient-to-br flex items-center justify-center text-white shadow-lg flex-shrink-0",
                            theme.iconGradient,
                            theme.shadow
                        )}>
                            <DynamicIcon name={icon} className="w-8 h-8" />
                        </div>
                        <h3 className={cn(
                            "text-2xl sm:text-3xl font-bold text-white font-heading transition-colors",
                            colorTheme === 'emerald' ? "group-hover:text-emerald-400" : "group-hover:text-orange-400"
                        )}>
                            <Link href={safeHref(ctaUrl) || "/contact"} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white hover:underline after:absolute after:inset-0">{title}</Link>
                        </h3>
                    </div>

                    <p className="text-brand-100/70 text-lg mb-8 leading-relaxed">
                        {description}
                    </p>

                    {/* Features */}
                    <div className="space-y-3 mb-8">
                        {features.map((feature, i) => (
                            <div key={i} className="flex items-center gap-3 text-brand-100/90">
                                <Check className={cn("w-5 h-5 flex-shrink-0", theme.text)} />
                                <span className="text-sm font-medium">{feature}</span>
                            </div>
                        ))}
                    </div>

                    {/* Divider */}
                    <div className={cn(
                        "h-px w-full bg-gradient-to-r from-transparent to-transparent mb-8",
                        colorTheme === 'emerald' ? "via-emerald-500/20" : "via-orange-500/20"
                    )} />

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-4 mb-8">
                        {stats.map((stat, i) => (
                            <div key={i}>
                                <AnimatedStat 
                                    value={stat.value} 
                                    prefix={stat.prefix} 
                                    suffix={stat.suffix} 
                                    className={cn("text-2xl font-bold block", theme.text)}
                                />
                                <div className="text-[10px] uppercase tracking-wider text-brand-100/50 mt-1">{stat.label}</div>
                            </div>
                        ))}
                    </div>

                    <div className="mt-auto">
                        <a href={applicationUrl(locale)} referrerPolicy="no-referrer" className={cn(
                            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white relative z-10 w-full py-4 rounded-xl border font-bold uppercase tracking-widest text-sm flex items-center justify-center group-hover:text-white transition-all duration-300",
                            theme.buttonBg,
                            theme.border,
                            theme.buttonText,
                            theme.buttonHoverBg
                        )}>
                            {applicationLabel(locale)} <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                        </a>
                    </div>
                </div>
            </Card>
        </div>
    );
}
