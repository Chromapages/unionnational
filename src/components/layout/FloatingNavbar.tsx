"use client";

import { useState, useCallback, useEffect, useRef, type MouseEvent } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowRight, Phone, Menu as MenuIcon, X as CloseIcon } from "lucide-react";
import { ServicesDropdown } from "./ServicesDropdown";
import { MobileSidebar } from "@/components/ui/MobileSidebar";
import { TabletNavigationDrawer } from "./TabletNavigationDrawer";
import { Link, usePathname } from "@/i18n/navigation";
import {
    siteNavigationItems,
    isNavigationPathActive,
    isServicePath,
    type ServiceSummary,
} from "./navigationData";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { usable } from "./drawer-locale-handoff";
import { Button } from "@/components/ui/Button";

type FloatingNavbarProps = {
    siteSettings?: {
        logo?: { asset?: { url?: string } };
        logoAlt?: { asset?: { url?: string } };
        companyName?: string;
        ctaButtonTextLocalized?: string;
        ctaButtonUrl?: string;
    };
    services?: ServiceSummary[];
};

const navbarStyles = {
    cta: "hidden md:inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-gold-500 px-6 py-3 font-heading text-sm font-bold text-brand-950 transition-colors duration-200 hover:bg-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300 motion-reduce:transition-none",
} as const;

export const VaultNavbar = ({ siteSettings, services }: FloatingNavbarProps) => {
    const t = useTranslations("Header");
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [tabletMenuOpen, setTabletMenuOpen] = useState(false);
    const [logoFailed, setLogoFailed] = useState(false);
    const [isCompact, setIsCompact] = useState(false);
    const [servicesOpen, setServicesOpen] = useState(false);
    const pathname = usePathname();
    const headerRef = useRef<HTMLElement>(null);
    const tabletModalRef = useRef<HTMLDivElement>(null);
    const scrollMarkerRef = useRef<HTMLSpanElement>(null);
    const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
    const logoLinkRef = useRef<HTMLAnchorElement>(null);
    const drawerReturnFocusRef = useRef<HTMLElement>(null);
    const bookingNavigationInProgressRef = useRef(false);

    useEffect(() => {
        const header = headerRef.current;
        if (!header) return;

        const updateHeaderHeight = () => {
            document.documentElement.style.setProperty("--header-height", `${header.getBoundingClientRect().height}px`);
        };

        updateHeaderHeight();
        const observer = new ResizeObserver(updateHeaderHeight);
        observer.observe(header);

        return () => observer.disconnect();
    }, []);

    const isServicesActive = isServicePath(pathname);

    const handleCloseSidebar = useCallback(() => setSidebarOpen(false), []);
    const handleCloseTabletMenu = useCallback(() => setTabletMenuOpen(false), []);
    const getLocaleReturnOpener = useCallback(() => {
        const toggle = mobileMenuButtonRef.current;
        const logo = logoLinkRef.current;
        return usable(toggle) ? toggle : usable(logo) ? logo : null;
    }, []);
    const handleToggleMenu = useCallback(() => {
        if (tabletMenuOpen) {
            setTabletMenuOpen(false);
            return;
        }
        drawerReturnFocusRef.current = mobileMenuButtonRef.current;
        if (window.matchMedia("(min-width: 768px)").matches) setTabletMenuOpen(true);
        else setSidebarOpen(true);
    }, [tabletMenuOpen]);

    const handleBookingClick = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
        if (bookingNavigationInProgressRef.current) {
            event.preventDefault();
            return;
        }

        bookingNavigationInProgressRef.current = true;
        window.setTimeout(() => {
            bookingNavigationInProgressRef.current = false;
        }, 750);
    }, []);

    useEffect(() => {
        const marker = scrollMarkerRef.current;
        if (!marker) return;
        const observer = new IntersectionObserver(([entry]) => setIsCompact(!entry.isIntersecting));
        observer.observe(marker);
        return () => observer.disconnect();
    }, []);

    const logoUrl = siteSettings?.logo?.asset?.url || siteSettings?.logoAlt?.asset?.url;
    const companyName = siteSettings?.companyName || t("defaultCompanyName");
    const isScorp = pathname === "/s-corp-tax-advantage";
    const ctaText = t("requestCall");
    useEffect(() => setLogoFailed(false), [logoUrl]);
    const brandLogo = !logoUrl || logoFailed ? (
        <span className="px-2 text-center font-heading text-sm font-bold leading-tight text-white">
            {companyName}
        </span>
    ) : (
        <Image
            src={logoUrl}
            alt={companyName}
            fill
            className="object-contain object-left"
            sizes="(min-width: 1024px) 288px, (min-width: 360px) 172px, 144px"
            priority
            onError={() => setLogoFailed(true)}
        />
    );

    useEffect(() => {
        const fullNavigation = window.matchMedia("(min-width: 1280px)");
        const tabletNavigation = window.matchMedia("(min-width: 768px)");
        const closeHiddenNavigation = () => {
            if (fullNavigation.matches) {
                drawerReturnFocusRef.current = logoLinkRef.current;
                setSidebarOpen(false);
                setTabletMenuOpen(false);
            } else setServicesOpen(false);
        };
        const closeOnTabletBoundary = () => {
            setSidebarOpen(false);
            setTabletMenuOpen(false);
        };
        closeHiddenNavigation();
        fullNavigation.addEventListener("change", closeHiddenNavigation);
        tabletNavigation.addEventListener("change", closeOnTabletBoundary);
        return () => {
            fullNavigation.removeEventListener("change", closeHiddenNavigation);
            tabletNavigation.removeEventListener("change", closeOnTabletBoundary);
        };
    }, []);

    return (
        <div
            ref={tabletModalRef}
            role={tabletMenuOpen ? "dialog" : undefined}
            aria-modal={tabletMenuOpen ? true : undefined}
            aria-label={tabletMenuOpen ? t("mainNavigationAria") : undefined}
            tabIndex={tabletMenuOpen ? -1 : undefined}
            className="contents"
        >
            <span ref={scrollMarkerRef} className="pointer-events-none absolute left-0 top-2 h-px w-px" aria-hidden="true" />
            <header
                ref={headerRef}
                data-compact={isCompact}
                data-scorp={isScorp}
                className="site-header fixed top-0 left-0 right-0 z-[1200] pt-[env(safe-area-inset-top)]"
            >
                <div className="strategy-dock mx-auto max-w-screen-2xl">
                    {/* Inner row: logo + nav + utilities */}
                    <div
                        className="strategy-dock-row flex min-h-16 items-center justify-between px-4 sm:px-5 lg:px-6"
                    >
                        {/* ── Left: Logo ── */}
                        <Link
                            ref={logoLinkRef}
                            href="/"
                            aria-label={t("logoHomeAria", {
                                company: companyName,
                            })}
                            className="strategy-logo-link flex min-h-11 shrink-0 items-center rounded-sm touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-300"
                        >
                            <div className="strategy-dock-logo relative flex h-[42px] w-[144px] items-center justify-center min-[360px]:w-[172px]">
                                {brandLogo}
                            </div>
                        </Link>

                        {/* ── Center: Desktop Nav (xl+) ── */}
                        <nav
                            aria-label={t("mainNavigationAria")}
                            className="strategy-nav-dock hidden xl:block"
                        >
                            <ul className="strategy-nav-list">
                            {siteNavigationItems.filter(({ id }) => ["services", "industries", "resources", "about", "shop"].includes(id)).map((link) => {
                                const isActive = isNavigationPathActive(pathname, link.href);
                                return (
                                    <li key={link.id} className="strategy-nav-entry">
                                    {link.id === "services" ? <ServicesDropdown
                                        services={services}
                                        isActive={isServicesActive}
                                        isOpen={servicesOpen}
                                        onOpenChange={setServicesOpen}
                                    /> : (
                                    <Link
                                        href={link.href}
                                        aria-current={isActive ? "page" : undefined}
                                        className={`
                                            strategy-nav-item relative whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300 motion-reduce:transition-none
                                            ${isActive ? "text-gold-400" : "text-white/90 hover:text-white"}
                                        `}
                                    >
                                        {isActive && (
                                            <span aria-hidden="true" className="absolute bottom-1 left-4 right-4 h-0.5 rounded-full bg-gold-500" />
                                        )}
                                        <span className="relative">{t(link.translationKey)}</span>
                                    </Link>
                                    )}
                                    </li>
                                );
                            })}
                            </ul>
                        </nav>

                        {/* ── Right: Utilities + CTA ── */}
                        <div className="strategy-utilities flex items-center gap-3">
                            {/* Subtle divider before utilities */}
                            <div className="hidden h-6 w-px bg-white/20 xl:block" aria-hidden="true" />

                            {/* Language toggle */}
                            <div className="strategy-locale hidden xl:block"><LocaleSwitcher dock /></div>

                            {/* Mobile conversion CTA — compact to preserve logo and menu touch targets. */}
                            {pathname !== "/contact" && <Link
                                href="/contact"
                                onClick={handleBookingClick}
                                aria-label={ctaText}
                                title={ctaText}
                                className="inline-flex h-12 w-auto shrink-0 touch-manipulation items-center justify-center gap-1.5 rounded-md px-2 text-gold-300 transition-[background-color,color,transform] hover:bg-white/10 hover:text-gold-200 active:scale-[0.96] active:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300 motion-reduce:transition-none md:hidden"
                            >
                                <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
                                <span className="text-xs font-bold">{t("requestShort")}</span>
                            </Link>}

                            {/* Primary CTA — always visible, sticky in fixed header */}
                            <Button asChild unstyled><Link
                                href="/contact"
                                onClick={handleBookingClick}
                                className={`${navbarStyles.cta} strategy-booking-cta`}
                            >
                                {ctaText}
                                <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                            </Link></Button>

                            {/* Mobile and tablet drawer trigger. */}
                            <Button unstyled
                                ref={mobileMenuButtonRef}
                                type="button"
                                onClick={handleToggleMenu}
                                className="flex h-12 w-12 shrink-0 touch-manipulation items-center justify-center rounded-md text-slate-200 transition-[background-color,color,transform] hover:bg-white/5 hover:text-white active:scale-[0.96] active:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300 motion-reduce:transition-none xl:hidden"
                                aria-expanded={sidebarOpen || tabletMenuOpen}
                                aria-controls={tabletMenuOpen ? "tablet-navigation" : "mobile-navigation"}
                                aria-label={tabletMenuOpen || sidebarOpen ? t("closeMenu") : t("openMenu")}
                            >
                                {tabletMenuOpen
                                    ? <CloseIcon className="h-6 w-6" aria-hidden="true" />
                                    : <MenuIcon className="h-6 w-6" aria-hidden="true" />}
                            </Button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Shared layout offset for the fixed header. */}
            <div aria-hidden="true" data-scorp={isScorp} className="site-header-offset" />

            <TabletNavigationDrawer
                isOpen={tabletMenuOpen}
                onClose={handleCloseTabletMenu}
                toggleRef={mobileMenuButtonRef}
                modalRef={tabletModalRef}
                localeReturnOpener={pathname === "/contact" ? getLocaleReturnOpener : undefined}
                services={services}
            />
            <MobileSidebar
                isOpen={sidebarOpen}
                onClose={handleCloseSidebar}
                returnFocusRef={drawerReturnFocusRef}
                localeReturnOpener={pathname === "/contact" ? getLocaleReturnOpener : undefined}
                brandLogo={brandLogo}
            />

        </div>
    );
};
