"use client";

import { useRef, useState } from "react";
import { ArrowRight, CircleCheck, Minus, Plus, ShoppingBag, Trash2, Lock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";

import { CartCover } from "./CartCover";
import { CartPriceReview } from "./CartPriceReview";
import { useCartCheckout } from "./useCartCheckout";
import { useCartStore } from "@/store/useCartStore";
import { classifyFulfillment, requiresShippingForFulfillment } from "@/lib/shop/commerce";
import { Button } from "@/components/ui/Button";
import { Alert, AlertDescription } from "@/components/ui/Alert";
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "@/components/ui/Toast";

interface CartPageClientProps {
    recoveryCta?: {
        title?: string;
        subtitle?: string;
        buttonText?: string;
        buttonUrl?: string;
    };
}

const formatPrice = (price: number, locale: string) =>
    new Intl.NumberFormat(locale === "es" ? "es-US" : "en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
    }).format(price);

const formatKeys = {
    physical: "printEdition", digital: "digitalEdition", audio: "audioEdition",
    bundle: "bundleEdition", service: "serviceEdition", unknown: "resourceEdition",
} as const;

export function CartPageClient({ recoveryCta }: CartPageClientProps) {
    const tCart = useTranslations("Shop.Cart");
    const locale = useLocale();
    const searchParams = useSearchParams();
    const items = useCartStore((state) => state.items);
    const updateQuantity = useCartStore((state) => state.updateQuantity);
    const removeItem = useCartStore((state) => state.removeItem);
    const setIsOpen = useCartStore((state) => state.setIsOpen);
    const subtotal = useCartStore(state => state.totalPrice);
    const { checkout, prices, isSubmitting, checkoutMessage } = useCartCheckout(items);
    const heading = useRef<HTMLHeadingElement>(null);
    const toastViewport = useRef<HTMLOListElement>(null);
    const [removed, setRemoved] = useState<{ title: string; sequence: number } | null>(null);
    const hasPrint = items.some(item => item.requiresShipping || requiresShippingForFulfillment(item.fulfillmentType ?? classifyFulfillment(item.format, item.editionName)));

    const handleContinueShopping = () => setIsOpen(false);

    function removeLine(id: string, title: string) {
        heading.current?.focus();
        removeItem(id);
        setRemoved(current => ({ title, sequence: (current?.sequence ?? 0) + 1 }));
    }

    return (
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="mb-10 flex flex-col gap-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-600">
                    {tCart("eyebrow")}
                </p>
                <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold tracking-tight text-brand-900 sm:text-4xl">
                    {tCart("reviewTitle")}
                </h1>
                <p className="max-w-2xl text-base leading-relaxed text-slate-600">
                    {tCart("reviewBody")}
                </p>
                {searchParams.get("checkout") === "cancelled" && (
                    <Alert variant="warning" role={undefined} className="mt-4 max-w-2xl font-medium">
                        <AlertDescription>{tCart("cancelled")}</AlertDescription>
                    </Alert>
                )}
            </div>

            {items.length === 0 ? (
                <div className="rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
                    <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <ShoppingBag className="h-8 w-8" />
                    </div>
                    <h2 className="text-2xl font-bold text-brand-900">
                        {tCart("empty")}
                    </h2>
                    <p className="mx-auto mt-3 max-w-xl text-slate-600">
                        {tCart("emptyBody")}
                    </p>

                    <div className="mt-8 flex flex-col items-center gap-4">
                        <Button asChild unstyled>
                            <Link
                                href="/shop"
                                onClick={handleContinueShopping}
                                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-900 px-6 py-3 text-sm font-bold uppercase tracking-[0.16em] text-gold-400 transition-colors hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900"
                            >
                                {tCart("continueShopping")}
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </Button>

                        {recoveryCta?.buttonUrl && (
                            <div className="max-w-xl rounded-2xl border border-slate-200 bg-slate-50 px-6 py-5 text-left">
                                <p className="text-sm font-bold text-brand-900">
                                    {recoveryCta.title || tCart("recoveryTitle")}
                                </p>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                                    {recoveryCta.subtitle || tCart("recoveryBody")}
                                </p>
                                <Link
                                    href={recoveryCta.buttonUrl}
                                    className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-brand-900 underline underline-offset-4"
                                >
                                    {recoveryCta.buttonText || tCart("recoveryCta")}
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
                    <div className="space-y-4">
                        {items.map((item) => {
                            const type = item.fulfillmentType ?? classifyFulfillment(item.format, item.editionName);

                            return (
                                <div
                                    key={item.id}
                                    className="flex gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"
                                >
                                    <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-2xl bg-slate-50">
                                        <CartCover image={item.image} sizes="80px" />
                                    </div>

                                <div className="flex min-w-0 flex-1 flex-col">
                                    <div className="flex items-start justify-between gap-4">
                                        <div>
                                            <Link
                                                href={`/shop/${item.slug}`}
                                                className="line-clamp-2 text-lg font-bold text-brand-900 hover:text-gold-600"
                                            >
                                                {item.title}
                                            </Link>
                                            <p className="mt-1 text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                                                {tCart(formatKeys[type])}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-700">{tCart(item.editionLanguage === "es" ? "editionSpanish" : item.editionLanguage === "en" ? "editionEnglish" : "editionLanguageUnknown")}</p>
                                        </div>

                                        <Button unstyled
                                            type="button"
                                            onClick={() => removeLine(item.id, item.title)}
                                            className="flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 text-slate-600 transition-colors hover:bg-slate-50 hover:text-red-700 focus-visible:outline-gold-700"
                                            aria-label={tCart("removeItem", { title: item.title })}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>

                                    <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-4">
                                        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-2 py-1">
                                            <Button unstyled
                                                type="button"
                                                onClick={() => {
                                                    if (item.quantity === 1) removeLine(item.id, item.title);
                                                    else updateQuantity(item.id, item.quantity - 1);
                                                }}
                                                className="flex min-h-11 min-w-11 items-center justify-center rounded-full p-1 text-slate-500 transition-colors hover:bg-white hover:text-brand-900"
                                                aria-label={tCart("decreaseQuantity", { title: item.title })}
                                            >
                                                <Minus className="h-3.5 w-3.5" />
                                            </Button>
                                            <span className="w-8 text-center text-sm font-bold text-brand-900">
                                                {item.quantity}
                                            </span>
                                            <Button unstyled
                                                type="button"
                                                disabled={item.quantity >= 99}
                                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                                className="flex min-h-11 min-w-11 items-center justify-center rounded-full p-1 text-slate-500 transition-colors hover:bg-white hover:text-brand-900"
                                                aria-label={tCart("increaseQuantity", { title: item.title })}
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>

                                        <div className="text-right">
                                            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">
                                                {tCart("lineTotal")}
                                            </p>
                                            <p className="text-lg font-bold text-brand-900">
                                                {formatPrice(Math.round(item.price * 100) * item.quantity / 100, locale)}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                </div>
                            );
                        })}
                    </div>

                    <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:sticky lg:top-24">
                        <h2 className="text-xl font-bold text-brand-900">{tCart("orderSummary")}</h2>
                        <div className="mt-6 space-y-3 text-sm">
                            <div className="flex items-center justify-between text-slate-600">
                                <span>{tCart("subtotal")}</span>
                                <span>{formatPrice(subtotal, locale)}</span>
                            </div>
                            <div className="flex items-center justify-between text-slate-600">
                                <span>{tCart("shipping")}</span>
                                <span>{tCart(hasPrint ? "shippingAtCheckout" : "notRequired")}</span>
                            </div>
                            <div className="flex items-center justify-between gap-4 text-slate-600">
                                <span>{tCart("tax")}</span>
                                <span>{tCart("taxCalculated")}</span>
                            </div>
                            <div className="border-t border-slate-200 pt-4">
                                <div className="flex items-center justify-between gap-4 text-lg font-bold text-brand-900">
                                    <span>{tCart("estimatedTotal")}</span>
                                    <span>{formatPrice(subtotal, locale)}</span>
                                </div>
                            </div>
                            <p className="text-xs text-slate-600">{tCart("taxAtCheckout")}</p>
                        </div>
                        {prices && <CartPriceReview items={items} prices={prices} />}

                        <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                            <div className="flex items-center gap-3 mb-2">
                                <Lock className="w-4 h-4 text-emerald-600" />
                                <span className="text-xs font-bold uppercase tracking-widest text-brand-900">{tCart("secureCheckout")}</span>
                            </div>
                            <p className="text-xs leading-relaxed text-slate-500">
                                {tCart("secureDescription")}
                            </p>
                            <div className="mt-4 pt-4 border-t border-slate-200/60 flex items-center justify-between">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{tCart("poweredByStripe")}</span>
                                <div className="flex gap-2">
                                    <div className="w-8 h-5 bg-slate-200 rounded-sm" /> {/* Placeholder for card icons if needed */}
                                    <div className="w-8 h-5 bg-slate-200 rounded-sm" />
                                </div>
                            </div>
                        </div>

                        {checkoutMessage && (
                            <Alert variant="warning" className="mt-4">
                                <AlertDescription>
                                    {checkoutMessage}{" "}<Link href="/contact" className="font-semibold underline">{tCart("recoveryCta")}</Link>
                                </AlertDescription>
                            </Alert>
                        )}

                        <Button unstyled
                            type="button"
                            onClick={checkout}
                            disabled={isSubmitting}
                            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-900 px-6 py-3.5 text-sm font-bold uppercase tracking-[0.16em] text-gold-400 transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {tCart(isSubmitting ? "startingCheckout" : prices ? "confirmQuote" : "checkout")}
                            <ArrowRight className="h-4 w-4" />
                        </Button>

                        <Button asChild unstyled>
                            <Link
                                href="/shop"
                                onClick={handleContinueShopping}
                                className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full border border-slate-200 px-6 py-3 text-sm font-bold uppercase tracking-[0.16em] text-brand-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900"
                            >
                                {tCart("continueShopping")}
                            </Link>
                        </Button>
                    </aside>
                </div>
            )}
            <ToastProvider label={tCart("toastAnnouncement")} duration={6000}>
                {removed && (
                    <Toast key={removed.sequence} type="background" onOpenChange={open => {
                        if (open) return;
                        if (toastViewport.current?.contains(document.activeElement)) heading.current?.focus({ preventScroll: true });
                        setRemoved(current => current === removed ? null : current);
                    }}>
                        <CircleCheck className="size-5 text-brand-500" aria-hidden="true" />
                        <div className="min-w-0">
                            <ToastTitle>{tCart("removedToastTitle")}</ToastTitle>
                            <ToastDescription>{removed.title}</ToastDescription>
                        </div>
                        <ToastClose aria-label={tCart("dismissToast")} />
                    </Toast>
                )}
                <ToastViewport
                    ref={toastViewport}
                    label={tCart("toastRegion", { shortcut: "F8" })}
                    className="bottom-[calc(var(--shop-cart-offset)+4.75rem)] sm:bottom-[calc(max(env(safe-area-inset-bottom,0px),var(--floating-cookie-inset,0px))+.75rem)]"
                />
            </ToastProvider>
        </section>
    );
}
