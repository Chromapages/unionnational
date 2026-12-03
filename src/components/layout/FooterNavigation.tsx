"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { trackFooterInteraction } from "@/lib/analytics/footerInteractions";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/Collapsible";

export interface FooterNavigationLink {
    href: string;
    label: string;
    emphasized?: boolean;
    analyticsEvent?: string;
    destinationId?: string;
    preserveCampaign?: boolean;
    className?: string;
}

export interface FooterNavigationGroup {
    id?: string;
    title: string;
    links: FooterNavigationLink[];
}

interface FooterNavigationProps {
    groups: FooterNavigationGroup[];
    navigationLabel: string;
}

function FooterLinkList({ links, campaignSearch, categoryId }: { links: FooterNavigationLink[]; campaignSearch: string; categoryId: string }) {
    return (
        <ul className="space-y-2">
            {links.map((link) => (
                <li key={link.href} className={link.emphasized ? "mt-3 border-t border-[#1b3d36] pt-3" : undefined}>
                    <Link
                        href={link.preserveCampaign && campaignSearch ? `${link.href}?${campaignSearch}` : link.href}
                        data-footer-event={link.analyticsEvent || "footer_navigation_item_navigate"}
                        data-footer-destination-id={link.destinationId || link.href}
                        data-footer-category-id={categoryId}
                        className={cn(`group inline-flex min-h-8 items-center text-sm leading-snug no-underline transition-colors duration-150 focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500 motion-reduce:transition-none ${
                            link.emphasized
                                ? "gap-1.5 font-semibold text-[#e2bb58] hover:text-[#f3db87]"
                                : "text-slate-300 hover:text-white"
                        }`, link.className)}
                    >
                        <span>{link.label}</span>
                        {link.emphasized ? (
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                        ) : null}
                    </Link>
                </li>
            ))}
        </ul>
    );
}

function MobileFooterGroup({ group, index, campaignSearch }: { group: FooterNavigationGroup; index: number; campaignSearch: string }) {
    const [expanded, setExpanded] = useState(false);
    const baseId = `footer-navigation-${index}`;
    const triggerId = `${baseId}-trigger`;
    const panelId = `${baseId}-panel`;
    const categoryId = group.id || `footer_group_${index}`;

    function handleOpenChange(open: boolean) {
        setExpanded(open);
        if (open) trackFooterInteraction("footer_navigation_group_expand", categoryId, categoryId);
    }

    return (
        <Collapsible open={expanded} onOpenChange={handleOpenChange}>
            <h2>
                <CollapsibleTrigger id={triggerId} aria-controls={panelId}
                    className="group flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 rounded-sm px-2 py-3 text-left text-xs font-bold uppercase tracking-[0.14em] text-[#e2bb58] motion-safe:transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500 data-[state=open]:bg-white/[0.08] data-[state=closed]:hover:bg-white/[0.04]"
                >
                    <span className="min-w-0 break-words">{group.title}</span>
                    <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 motion-safe:transition-transform group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
            </h2>
            <CollapsibleContent
                id={panelId}
                role="region"
                aria-labelledby={triggerId}
                aria-hidden={!expanded || undefined}
                inert={!expanded || undefined}
                className="overflow-hidden motion-safe:data-[state=open]:animate-[footer-links-expand_150ms_ease-out] motion-safe:data-[state=closed]:animate-[footer-links-collapse_150ms_ease-out]"
            >
                <div className="px-2 pt-2 pb-4">
                    <FooterLinkList links={group.links} campaignSearch={campaignSearch} categoryId={categoryId} />
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}

export function FooterNavigation({ groups, navigationLabel }: FooterNavigationProps) {
    const [campaignSearch, setCampaignSearch] = useState("");

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const campaignParams = new URLSearchParams();
        for (const [key, value] of params) {
            if (key.startsWith("utm_") || key === "gclid" || key === "fbclid") campaignParams.set(key, value);
        }
        setCampaignSearch(campaignParams.toString());
    }, []);

    return (
        <nav aria-label={navigationLabel} className="min-w-0">
            <div
                data-testid="footer-desktop-navigation"
                className="hidden items-start gap-x-8 lg:grid lg:grid-cols-4"
            >
                {groups.map((group, index) => {
                    const headingId = `footer-desktop-group-${index}`;
                    const categoryId = group.id || `footer_group_${index}`;
                    return (
                        <section key={group.title} aria-labelledby={headingId} className="min-w-0">
                            <h2
                                id={headingId}
                                className="font-heading mb-4 block border-b border-[#1b3d36] pb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#e2bb58]"
                            >
                                {group.title}
                            </h2>
                            <FooterLinkList links={group.links} campaignSearch={campaignSearch} categoryId={categoryId} />
                        </section>
                    );
                })}
            </div>

            <div className="divide-y divide-white/10 border-y border-white/10 lg:hidden">
                {groups.map((group, index) => (
                    <MobileFooterGroup key={group.title} group={group} index={index} campaignSearch={campaignSearch} />
                ))}
            </div>
        </nav>
    );
}
