import { Link } from "@/i18n/navigation";
import { CheckCircle2, ShoppingBag, ArrowRight, Mail, Download, Package } from "lucide-react";
import { getStripe } from "@/lib/stripe";
import { ClearCartAfterPurchase } from "@/components/shop/ClearCartAfterPurchase";
import { MetaBookPurchase } from "@/components/shop/MetaBookPurchase";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import type Stripe from "stripe";
import { validOrderMetadataSignature, verifiedOrderItems } from "@/lib/shop/fulfillment";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getEnv } from "@/lib/config/env";
import { isCheckoutSessionId, receiptCookieName, receiptReferenceCandidates, receiptSessionWithSecrets, receiptSigningSecrets, shopOrderHash } from "@/lib/shop/payment-security";
import { checkRateLimit } from "@/lib/security/rate-limiter";
import { leadRequesterKey } from "@/lib/security/lead-ingress";
import { Button } from "@/components/ui/Button";
import { Alert, AlertDescription } from "@/components/ui/Alert";
import { paymentsEnabled } from "@/lib/shop/payments-enabled.mjs";

export const metadata: Metadata = { robots: { index: false, follow: false } };

interface SuccessPageProps {
    params: Promise<{ locale: string }>;
    searchParams: Promise<{ session_id?: string | string[]; receipt?: string | string[] }>;
}

function receiptMoney(locale: string, currency: string) {
    const format = new Intl.NumberFormat(locale === "es" ? "es-US" : "en-US", { style: "currency", currency });
    const divisor = 10 ** (currency === "ISK" || currency === "UGX" ? 2 : (format.resolvedOptions().maximumFractionDigits ?? 2));
    return { format: (amount: number) => format.format(amount / divisor), divisor };
}

export default async function ShopSuccessPage({ searchParams, params }: SuccessPageProps) {
    if (!paymentsEnabled()) {
        const { locale } = await params;
        redirect(`/${locale === "es" ? "es" : "en"}/contact`);
    }
    const [{ session_id, receipt }, paramsValue] = await Promise.all([searchParams, params]);
    const locale = paramsValue.locale === "es" ? "es" : "en";
    const base = `/${locale}/shop/success`;
    const secrets = receiptSigningSecrets();
    if (session_id !== undefined) {
        if (isCheckoutSessionId(session_id) && secrets.length) {
            const jar = await cookies();
            for (const reference of receiptReferenceCandidates(session_id, secrets)) {
                const proof = jar.get(receiptCookieName(reference)!)?.value;
                if (receiptSessionWithSecrets(proof, reference, secrets) === session_id) redirect(`${base}?receipt=${reference}`);
            }
        }
        redirect(base);
    }

    const reference = typeof receipt === "string" && receiptCookieName(receipt) ? receipt : null;
    const cookieName = receiptCookieName(reference);
    const proof = cookieName && secrets.length ? (await cookies()).get(cookieName)?.value : undefined;
    const sessionId = receiptSessionWithSecrets(proof, reference, secrets);
    const orderHash = sessionId ? shopOrderHash(sessionId) : null;
    const supportReference = orderHash ? `order_${orderHash}` : null;
    let session: Stripe.Checkout.Session | null = null;
    let lines: Stripe.ApiList<Stripe.LineItem> | undefined;
    let temporaryError = false;

    if (sessionId) {
        try {
            const identifier = leadRequesterKey({ headers: await headers() } as Request);
            if ((identifier !== "anonymous" && !(await checkRateLimit(`shop-receipt:${identifier}`, 30, 60_000)).success)
                || !(await checkRateLimit("shop-receipt:global", 120, 60_000)).success) {
                temporaryError = true;
            } else {
                const sessions = getStripe().checkout.sessions;
                session = await sessions.retrieve(sessionId, { expand: ["line_items"] });
                if (session.id !== sessionId || session.mode !== "payment" || session.metadata?.order_source !== "unt_bookstore") {
                    session = null;
                } else if (session.payment_status === "paid" && session.status === "complete") {
                    lines = session.line_items && !session.line_items.has_more
                        ? session.line_items
                        : await sessions.listLineItems(sessionId, { limit: 100 });
                    if (lines.has_more || !lines.data.length || session.amount_total == null || !/^[a-z]{3}$/.test(session.currency ?? "")) {
                        throw new Error("Incomplete paid receipt");
                    }
                }
            }
        } catch (error) {
            session = null;
            temporaryError = !(error && typeof error === "object" && (("code" in error && error.code === "resource_missing")
                || ("statusCode" in error && error.statusCode === 404)));
            if (temporaryError) console.error("Unable to verify Stripe checkout session");
        }
    }

    const t = await getTranslations({ locale, namespace: "Shop.Success" });
    const amountTotal = session?.amount_total;
    if (!reference || !orderHash || !supportReference || !session || session.payment_status !== "paid" || session.status !== "complete" || !lines || amountTotal == null) {
        const state = temporaryError ? "temporaryError" : !session ? "missing"
            : session.status === "expired" && session.payment_status === "unpaid" ? "expired" : "pending";
        return (
            <main id="main-content" tabIndex={-1} className="min-h-[70vh] flex flex-col items-center justify-center py-20 px-4 bg-slate-50/30">
                <div className="max-w-2xl text-center">
                    <div className="mb-8 flex justify-center">
                        <div className="bg-white p-6 rounded-3xl shadow-xl border border-amber-100">
                            <Package className="w-14 h-14 text-amber-500" />
                        </div>
                    </div>
                    <h1 className="text-4xl md:text-5xl font-bold text-brand-900 font-heading mb-5 tracking-tight">
                        {t(`${state}Title`)}
                    </h1>
                    <p className="text-lg text-slate-600 mb-8">
                        {t(`${state}Body`)}
                    </p>
                    {supportReference && <p className="mb-6 break-all text-sm text-slate-700">{t("receiptReference", { reference: supportReference })}</p>}
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        {(state === "pending" || temporaryError) && reference && (
                            <Button asChild unstyled><a href={`${base}?receipt=${reference}`} className="w-full sm:w-auto px-8 py-4 bg-brand-900 text-gold-400 font-bold rounded-2xl">
                                {t("tryAgain")}
                            </a></Button>
                        )}
                        {state === "expired" && (
                            <Button asChild unstyled><Link href="/shop/cart" className="w-full sm:w-auto px-8 py-4 bg-brand-900 text-gold-400 font-bold rounded-2xl">
                                {t("returnCart")}
                            </Link></Button>
                        )}
                        <Button asChild unstyled><Link href="/contact" className="w-full sm:w-auto px-8 py-4 bg-white border-2 border-slate-200 text-brand-900 font-bold rounded-2xl">
                            {t("contactSupport")}
                        </Link></Button>
                    </div>
                </div>
            </main>
        );
    }

    const currency = (session.currency ?? "usd").toUpperCase();
    const money = receiptMoney(locale, currency);
    // Keep the cart replay fence stable when a Stripe session is seen under both receipt keys.
    const replayKey = `order_${orderHash.slice(0, 32)}`;
    const metadataSecret = getEnv("STRIPE_WEBHOOK_SECRET");
    const metadataItems = metadataSecret && validOrderMetadataSignature(session.metadata, metadataSecret)
        ? verifiedOrderItems(session.metadata, lines, session.currency) ?? [] : [];
    const hasDigital = metadataItems.some(item => item.t === "digital" || item.t === "audio" || item.t === "bundle");
    const hasPhysical = metadataItems.some(item => item.sh);
    const breakdown = [
        ["receiptSubtotal", session.amount_subtotal],
        ["receiptDiscount", session.total_details?.amount_discount ? -session.total_details.amount_discount : undefined],
        ["receiptShipping", session.total_details?.amount_shipping],
        ["receiptTax", session.total_details?.amount_tax],
    ] as const;

    return (
        <main id="main-content" tabIndex={-1} className="min-h-[70vh] flex flex-col items-center justify-center py-20 px-4 bg-slate-50/30">
            {process.env.META_BOOK_PURCHASE_ENABLED === "true" && metadataItems.length > 0 && <MetaBookPurchase reference={reference} locale={locale} />}
            {metadataItems.length > 0 && <ClearCartAfterPurchase sessionId={replayKey} purchasedItems={metadataItems.flatMap(item =>
                typeof item.p === "string" && typeof item.q === "number" && Number.isInteger(item.q) && item.q > 0
                    ? [{ productId: item.p, editionId: item.ce === null ? undefined : typeof item.ce === "string" ? item.ce : typeof item.e === "string" ? item.e : undefined, quantity: item.q }]
                    : [],
            )} />}
            <div className="max-w-3xl w-full text-center">
                {/* Success Icon */}
                <div className="mb-10 flex justify-center">
                    <div className="relative">
                        <div className="absolute inset-0 bg-emerald-100 rounded-full scale-150 motion-safe:animate-pulse blur-2xl opacity-40"></div>
                        <div className="relative bg-white p-6 rounded-3xl shadow-2xl shadow-emerald-500/10 border border-emerald-50">
                            <CheckCircle2 className="w-16 h-16 text-emerald-500" />
                        </div>
                    </div>
                </div>

                <h1 className="text-4xl md:text-6xl font-bold text-brand-900 font-heading mb-6 tracking-tight">
                    {t("paidTitle")}
                </h1>
                <p className="text-xl text-slate-600 mb-10 max-w-xl mx-auto leading-relaxed">
                    {t("paidBody")}
                </p>
                {session.metadata?.fulfillment_status !== "fulfilled" && (
                    <Alert variant="warning" role="status" className="mx-auto mb-8 max-w-xl"><AlertDescription>{t("fulfillmentPending")}</AlertDescription></Alert>
                )}

                    <div className="mb-12 bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden text-left mx-auto max-w-lg">
                        <div className="bg-brand-900 px-6 py-4">
                            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-gold-400">{t("orderSummary")}</h2>
                            <p className="mt-2 break-all text-xs text-white">{t("receiptReference", { reference: supportReference })}</p>
                        </div>
                        <div className="p-8">
                            <ul className="mb-5 space-y-4 border-b border-slate-100 pb-5">
                                {lines.data.map(item => (
                                    <li key={item.id} className="flex justify-between gap-3 text-sm text-brand-900">
                                        <div className="min-w-0">
                                            <p className="break-words font-semibold">{t("receiptItem", { title: item.description || t("receiptItemFallback"), quantity: item.quantity ?? 1 })}</p>
                                            {item.price?.unit_amount != null && <p className="mt-1 text-xs text-slate-600">{t("receiptUnitPrice", { amount: money.format(item.price.unit_amount) })}</p>}
                                        </div>
                                        <span className="shrink-0 tabular-nums">{money.format(item.amount_total)}</span>
                                    </li>
                                ))}
                            </ul>
                            <dl className="mb-5 space-y-2 text-sm text-slate-700">
                                {breakdown.map(([key, amount]) => amount != null && <div key={key} className="flex justify-between gap-3"><dt>{t(key)}</dt><dd className="tabular-nums">{money.format(amount)}</dd></div>)}
                            </dl>
                            <div className="flex justify-between items-center mb-6 pb-6 border-b border-slate-50">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-slate-50 rounded-lg flex items-center justify-center">
                                        <Package className="w-5 h-5 text-slate-400" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-brand-900">{t("totalCharged")}</p>
                                        <p className="text-xs text-slate-500">{t("securePayment")}</p>
                                    </div>
                                </div>
                                <span className="text-2xl font-bold text-brand-900">{money.format(amountTotal)}</span>
                            </div>
                            
                            <div className="space-y-4">
                                {hasDigital && (
                                    <div className="flex gap-4">
                                        <div className="w-8 h-8 bg-gold-50 rounded-full flex items-center justify-center shrink-0">
                                            <Mail className="w-4 h-4 text-gold-600" />
                                        </div>
                                        <p className="text-sm text-slate-600">
                                            {t("digitalNote")}
                                        </p>
                                    </div>
                                )}
                                {hasPhysical && (
                                    <div className="flex gap-4">
                                        <div className="w-8 h-8 bg-brand-50 rounded-full flex items-center justify-center shrink-0">
                                            <Package className="w-4 h-4 text-brand-600" />
                                        </div>
                                        <p className="text-sm text-slate-600">
                                            {t("physicalNote")}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                {/* Next Steps Grid */}
                <div className="grid sm:grid-cols-2 gap-4 mb-12 max-w-2xl mx-auto">
                    <div className="p-8 bg-white rounded-3xl border border-slate-100 shadow-sm text-left group hover:border-gold-500/20 transition-all">
                        <div className="w-12 h-12 bg-slate-900 text-gold-400 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                            <Mail className="w-6 h-6" />
                        </div>
                        <h3 className="font-bold text-brand-900 mb-2">{t("orderHelpTitle")}</h3>
                        <p className="text-sm text-slate-500 leading-relaxed">
                            {t("orderHelpBody")}
                        </p>
                    </div>
                    {hasDigital ? (
                        <div className="p-8 bg-white rounded-3xl border border-slate-100 shadow-sm text-left group hover:border-gold-500/20 transition-all">
                            <div className="w-12 h-12 bg-slate-900 text-gold-400 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                                <Download className="w-6 h-6" />
                            </div>
                            <h3 className="font-bold text-brand-900 mb-2">{t("digitalTitle")}</h3>
                            <p className="text-sm text-slate-500 leading-relaxed">
                                {t("digitalBody")}
                            </p>
                            {metadataItems.length === 1 && metadataItems[0].policy === "bundle-flat5-v1" && (
                                <form method="post" action="/api/shop/download" className="mt-4 flex flex-wrap gap-3">
                                    <input type="hidden" name="receipt" value={reference} />
                                    <p className="w-full text-sm text-slate-700">{locale === "es"
                                        ? "Descarga en este navegador durante las 24 horas posteriores al inicio del pago. Si aún se procesa, vuelve a intentarlo más tarde."
                                        : "Download in this browser within 24 hours of starting checkout. If processing is pending, try again later."}</p>
                                    {(["pdf", "audio"] as const).map(format => (
                                        <button key={format} type="submit" name="format" value={format}
                                            className="min-h-12 rounded-xl bg-brand-900 px-4 text-white focus-visible:outline-2 focus-visible:outline-offset-4">
                                            {format === "pdf" ? (locale === "es" ? "Descargar PDF" : "Download PDF")
                                                : (locale === "es" ? "Descargar audiolibro" : "Download audiobook")}
                                        </button>
                                    ))}
                                </form>
                            )}
                        </div>
                    ) : hasPhysical ? (
                        <div className="p-8 bg-white rounded-3xl border border-slate-100 shadow-sm text-left group hover:border-gold-500/20 transition-all">
                            <div className="w-12 h-12 bg-slate-900 text-gold-400 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                                <Package className="w-6 h-6" />
                            </div>
                            <h3 className="font-bold text-brand-900 mb-2">{t("shippingTitle")}</h3>
                            <p className="text-sm text-slate-500 leading-relaxed">
                                {t("shippingBody")}
                            </p>
                        </div>
                    ) : null}
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                    <Button asChild unstyled><Link
                        href="/shop"
                        className="w-full sm:w-auto px-10 py-5 bg-brand-900 text-gold-400 font-black uppercase tracking-[0.2em] rounded-2xl shadow-2xl shadow-brand-900/20 hover:bg-brand-800 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-3"
                    >
                        <ShoppingBag className="w-5 h-5" />
                        {t("continueShopping")}
                    </Link></Button>
                    <Button asChild unstyled><Link
                        href="/"
                        className="w-full sm:w-auto px-10 py-5 bg-white border-2 border-slate-200 text-brand-900 font-bold rounded-2xl hover:bg-slate-50 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-3"
                    >
                        {t("returnHome")}
                        <ArrowRight className="w-5 h-5" />
                    </Link></Button>
                </div>

                <div className="mt-20 pt-8 border-t border-slate-200/60 max-w-xl mx-auto">
                    <p className="text-sm text-slate-400">
                        {t("needAssistance")} <Link href="/contact" className="text-brand-700 font-bold hover:text-gold-600 transition-colors">{t("contactOrderSupport")}</Link>
                    </p>
                </div>
            </div>
        </main>
    );
}

