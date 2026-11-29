"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { DrawerExitCommit, useDrawerLocaleHandoff, type ReturnOpener } from "./drawer-locale-handoff";
import {
    getServiceHref,
    getServiceLabelKey,
    isNavigationPathActive,
    isServicePath,
    mergeServiceNavigationData,
    siteNavigationItems,
    type ServiceSummary,
} from "./navigationData";
import { Button } from "@/components/ui/Button";

type TabletNavigationDrawerProps = {
    isOpen: boolean;
    onClose: () => void;
    toggleRef: RefObject<HTMLElement | null>;
    modalRef: RefObject<HTMLDivElement | null>;
    services?: ServiceSummary[];
    localeReturnOpener?: ReturnOpener;
};

const drawerNavigationIds = ["industries", "resources", "about", "shop"];
const serviceDisplayOrder = ["/s-corp-tax-advantage", "/tax-planning", "/strategic-bookkeeping", "/fractional-cfo", "/tax-preparation-and-filing", "/back-taxes-irs-tax-resolution", "/new-business-formation", "/payroll-services"];
const getServiceOrder = (href: string) => {
    const index = serviceDisplayOrder.indexOf(href);
    return index === -1 ? serviceDisplayOrder.length : index;
};
const focusableSelector = 'a[href], button:not([disabled])';
const getFocusableElements = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) => element.tabIndex >= 0 && !element.closest("[hidden], [inert]") && element.getClientRects().length > 0,
    );
const drawerLinkClassName =
    "relative flex min-h-12 items-center rounded-md px-3 text-base font-medium text-white transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300 motion-reduce:transition-none";

export const TabletNavigationDrawer = ({ isOpen, onClose, toggleRef, modalRef, services, localeReturnOpener }: TabletNavigationDrawerProps) => {
    const t = useTranslations("Header");
    const pathname = usePathname();
    const prefersReducedMotion = useReducedMotion();
    const [servicesExpanded, setServicesExpanded] = useState(false);
    const drawerRef = useRef<HTMLDivElement>(null);
    const backdropRef = useRef<HTMLDivElement>(null);
    const { closeDrawerForLocale, release, detached } = useDrawerLocaleHandoff(isOpen, onClose, drawerRef, localeReturnOpener);
    const previousPathnameRef = useRef(pathname);

    const isServicesActive = isServicePath(pathname);
    const serviceLinks = mergeServiceNavigationData(services).filter((service) => !getServiceHref(service).startsWith("/industries/"))
        .sort((first, second) => getServiceOrder(getServiceHref(first)) - getServiceOrder(getServiceHref(second)));
    const navigationLinks = siteNavigationItems.filter(({ id }) => drawerNavigationIds.includes(id));
    const motionTransition = prefersReducedMotion ? { duration: 0 } : { duration: 0.22, ease: "easeOut" as const };

    useEffect(() => {
        if (isOpen && previousPathnameRef.current !== pathname) onClose();
        previousPathnameRef.current = pathname;
    }, [isOpen, onClose, pathname]);

    useEffect(() => {
        if (!isOpen) return;

        const modal = modalRef.current;
        const drawer = drawerRef.current;
        const toggle = toggleRef.current;
        if (!modal || !drawer) return;

        // The existing header close control belongs to the modal, not the inert background.
        const backgroundElements: Element[] = [];
        let ancestor: HTMLElement | null = modal;
        while (ancestor && ancestor !== document.body) {
            for (const sibling of ancestor.parentElement?.children ?? []) {
                if (sibling !== ancestor && !sibling.hasAttribute("inert")) {
                    backgroundElements.push(sibling);
                    sibling.setAttribute("inert", "");
                }
            }
            ancestor = ancestor.parentElement;
        }
        drawer.removeAttribute("inert");
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const focusDrawer = () => (getFocusableElements(drawer)[0] ?? modal).focus();
        const handleDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onClose();
                return;
            }
            if (event.key !== "Tab") return;
            const elements = getFocusableElements(modal);
            const first = elements[0];
            const last = elements[elements.length - 1];
            if (!first || !last) {
                event.preventDefault();
                modal.focus();
            } else if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        const handleFocusIn = (event: FocusEvent) => {
            if (event.target instanceof Node && !modal.contains(event.target)) focusDrawer();
        };
        document.addEventListener("keydown", handleDocumentKeyDown);
        document.addEventListener("focusin", handleFocusIn);

        const focusFrame = requestAnimationFrame(focusDrawer);

        return () => {
            cancelAnimationFrame(focusFrame);
            drawer.setAttribute("inert", "");
            backgroundElements.forEach((element) => element.removeAttribute("inert"));
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", handleDocumentKeyDown);
            document.removeEventListener("focusin", handleFocusIn);
            if (release(drawer)) return;
            requestAnimationFrame(() => {
                const target = toggle?.isConnected && toggle.getClientRects().length > 0
                    ? toggle : getFocusableElements(modal)[0];
                target?.focus();
            });
        };
    }, [isOpen, onClose, toggleRef, modalRef, release]);

    const handleToggleServices = () => setServicesExpanded((expanded) => !expanded);

    const renderActiveIndicator = () => (
        <span aria-hidden="true" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-gold-400" />
    );

    return (
        <AnimatePresence onExitComplete={() => setServicesExpanded(false)}>
            {isOpen && (
                <>
                    <motion.div
                        ref={backdropRef}
                        key="tablet-navigation-backdrop"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={motionTransition}
                        onClick={onClose}
                        aria-hidden="true"
                        className="fixed inset-x-0 bottom-0 top-[var(--header-height)] z-[1190] bg-black/60 xl:hidden"
                    />
                    <motion.div
                        key="tablet-navigation-drawer"
                        ref={drawerRef}
                        id="tablet-navigation"
                        initial={{ x: "100%" }}
                        animate={{ x: 0 }}
                        exit={{ x: "100%" }}
                        transition={motionTransition}
                        className="fixed bottom-0 right-0 top-[var(--header-height)] z-[1195] flex w-[44vw] min-w-[17rem] max-w-[30rem] flex-col overflow-y-auto bg-[#0D2E2B] px-5 pb-8 pt-4 xl:hidden"
                    >
                        <nav aria-label={t("mobileNavigationAria")}>
                            <ul className="m-0 list-none space-y-1 p-0">
                                <li>
                                    <Button unstyled
                                        type="button"
                                        id="tablet-services-button"
                                        onClick={handleToggleServices}
                                        aria-expanded={servicesExpanded}
                                        aria-controls="tablet-services-list"
                                        className={cn(drawerLinkClassName, "w-full justify-between text-left")}
                                    >
                                        {isServicesActive && renderActiveIndicator()}
                                        <span>{t("services")}</span>
                                        <ChevronDown
                                            aria-hidden="true"
                                            className={cn("h-5 w-5 transition-transform motion-reduce:transition-none", servicesExpanded && "rotate-180")}
                                        />
                                    </Button>
                                    <ul
                                        id="tablet-services-list"
                                        hidden={!servicesExpanded}
                                        className="m-0 list-none space-y-0.5 p-0 pb-2 pl-3"
                                    >
                                        {serviceLinks.map((service) => {
                                            const href = getServiceHref(service);
                                            const labelKey = getServiceLabelKey(href);
                                            const isCurrent = isNavigationPathActive(pathname, href);
                                            return (
                                                <li key={service._id || service.slug?.current || href}>
                                                    <Link
                                                        href={href}
                                                        onClick={onClose}
                                                        aria-current={isCurrent ? "page" : undefined}
                                                        className={cn(drawerLinkClassName, "text-sm font-normal text-slate-200", isCurrent && "text-gold-300")}
                                                    >
                                                        {isCurrent && renderActiveIndicator()}
                                                        {labelKey ? t(labelKey) : service.title || t("servicesDropdownFallbackServiceTitle")}
                                                    </Link>
                                                </li>
                                            );
                                        })}
                                        <li>
                                            <Link
                                                href="/services"
                                                onClick={onClose}
                                                aria-current={pathname === "/services" ? "page" : undefined}
                                                className={cn(drawerLinkClassName, "text-sm font-semibold text-gold-300")}
                                            >
                                                {t("servicesDropdownViewAll")}
                                            </Link>
                                        </li>
                                    </ul>
                                </li>
                                {navigationLinks.map((link) => {
                                    const isActive = isNavigationPathActive(pathname, link.href);
                                    return (
                                        <li key={link.id}>
                                            <Link
                                                href={link.href}
                                                onClick={onClose}
                                                aria-current={isActive ? "page" : undefined}
                                                className={cn(drawerLinkClassName, isActive && "text-gold-300")}
                                            >
                                                {isActive && renderActiveIndicator()}
                                                {t(link.translationKey)}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </nav>
                        <div aria-hidden="true" className="my-5 h-px bg-white/20" />
                        <LocaleSwitcher dock onLocaleChange={onClose} closeDrawerForLocale={closeDrawerForLocale} />
                    </motion.div>
                    {localeReturnOpener && <DrawerExitCommit panel={drawerRef} backdrop={backdropRef} onDetached={detached} />}
                </>
            )}
        </AnimatePresence>
    );
};
