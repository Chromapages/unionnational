import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";

export const revalidate = 60; // Revalidate every minute

import { ContactHero } from "@/components/contact/ContactHero";
import { ContactDraftNavigationProvider } from "@/components/contact/ContactDraftNavigation";
import { FAQSection } from "@/components/home/FAQSection";
import { JsonLd } from "@/components/seo/JsonLd";
import { MetaReviewedPage } from "@/components/seo/MetaReviewedPage";
import { sanityFetch } from "@/sanity/lib/live";
import { CONTACT_SETTINGS_QUERY, FAQ_QUERY, SITE_SETTINGS_QUERY } from "@/sanity/lib/queries";
import type { Metadata } from "next";
import { urlFor } from "@/sanity/lib/image";
import { getTranslations } from "next-intl/server";
import { Mail, MapPin, Phone } from "lucide-react";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";
import { portalPublicLink } from "@/lib/client-intake/config";

// Owner-approved public details (TASKS.md, WEB-INT-05). CMS values do not override them.
const contactPhone = "(385) 425-5410";
const contactPhoneHref = "tel:+13854255410";
const contactEmail = "hello@unionnationaltax.com";
const officeAddress = { street: "287 E 950 S", city: "Orem", state: "UT", zip: "84058" };

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await props.params;
    const t = await getTranslations({ locale, namespace: "ContactPage.metadata" });
    const { data: settings } = await sanityFetch({ query: CONTACT_SETTINGS_QUERY, params: { locale } });
    const seo = settings?.seo;

    const title = seo?.metaTitle || t("title");
    const description = t("description");

    const ogImage = seo?.openGraphImage
        ? urlFor(seo.openGraphImage).width(1200).height(630).url()
        : undefined;

    return {
        title,
        description,
        alternates: localizedAlternates(locale, "/contact"),
        ...(seo?.noIndex ? { robots: { index: false, follow: false } } : {}),
        openGraph: {
            title,
            description,
            ...(ogImage ? { images: [ogImage] } : {}),
        },
        twitter: {
            title,
            description,
            ...(ogImage ? { images: [ogImage] } : {}),
        },
    };
}

export default async function ContactPage(props: { params: Promise<{ locale: string }> }) {
    const params = await props.params;
    const locale = params.locale;
    const clientPortal = portalPublicLink();
    const [{ data: settings }, { data: siteSettings }, { data: faqs }, t, metadata, office] = await Promise.all([
        sanityFetch({ query: CONTACT_SETTINGS_QUERY, params: { locale } }),
        sanityFetch({ query: SITE_SETTINGS_QUERY, params: { locale } }),
        sanityFetch({ query: FAQ_QUERY, params: { locale } }),
        getTranslations({ locale, namespace: "ContactPage.details" }),
        getTranslations({ locale, namespace: "ContactPage.metadata" }),
        getTranslations({ locale, namespace: "ContactPage.officeAlternative" }),
    ]);

    return (
        <MetaReviewedPage pathname={`/${locale}/contact`} excluded={settings?.seo?.noIndex === true}>
        <ContactDraftNavigationProvider>
        <div className="min-h-dvh bg-surface flex flex-col font-sans text-brand-900 antialiased selection:bg-gold-500 selection:text-white overflow-x-clip">
            <JsonLd siteSettings={siteSettings ?? {}} contactSettings={{ contactPhone: contactPhoneHref.slice(4), contactEmail, officeAddress, seo: { metaDescription: metadata("description") } }} />
            <HeaderWrapper />

            <main id="main-content" tabIndex={-1}>
                <ContactHero
                    calendarUrl={settings?.ghlCalendarUrl}
                    faqQuestions={(faqs || []).slice(0, 2).map((faq: { question?: string }) => faq.question).filter(Boolean) as string[]}
                    officeAlternative={{ description: office("description"), phoneLabel: t("phone"), phone: contactPhone, phoneHref: contactPhoneHref, emailLabel: t("email"), email: contactEmail, callLabel: office("call") }}
                />

                <FAQSection initialLimit={3} />

                <section aria-labelledby="contact-details-title" className="border-t border-slate-200 bg-white py-14 sm:py-16">
                    <div className="mx-auto max-w-6xl px-5 sm:px-6">
                        <div className="max-w-2xl">
                            <h2 id="contact-details-title" className="font-heading text-3xl font-bold text-brand-900">{t("title")}</h2>
                            <p className="mt-3 text-slate-600">{t("description")}</p>
                        </div>
                        <div data-meta-office-links className="mt-8 grid gap-4 md:grid-cols-3">
                            <a href={contactPhoneHref} className="flex min-h-24 items-center gap-4 rounded-2xl border border-slate-200 p-5 transition hover:border-gold-400 hover:bg-gold-50 focus-visible:outline-2 focus-visible:outline-gold-500"><Phone className="h-5 w-5 shrink-0 text-gold-600" aria-hidden="true" /><span><span className="block text-xs font-bold uppercase tracking-wide text-slate-600">{t("phone")}</span><span className="mt-1 block font-semibold text-brand-900">{contactPhone}</span></span></a>
                            <a href={`mailto:${contactEmail}`} className="flex min-h-24 items-center gap-4 rounded-2xl border border-slate-200 p-5 transition hover:border-gold-400 hover:bg-gold-50 focus-visible:outline-2 focus-visible:outline-gold-500"><Mail className="h-5 w-5 shrink-0 text-gold-600" aria-hidden="true" /><span className="min-w-0"><span className="block text-xs font-bold uppercase tracking-wide text-slate-600">{t("email")}</span><span className="mt-1 block break-all font-semibold text-brand-900">{contactEmail}</span></span></a>
                            <div className="flex min-h-24 items-center gap-4 rounded-2xl border border-slate-200 p-5"><MapPin className="h-5 w-5 shrink-0 text-gold-600" aria-hidden="true" /><span><span className="block text-xs font-bold uppercase tracking-wide text-slate-600">{t("office")}</span><span className="mt-1 block font-semibold text-brand-900">{officeAddress.street}, {officeAddress.city}, {officeAddress.state} {officeAddress.zip}</span></span></div>
                        </div>
                        {clientPortal && <a href={clientPortal} rel="noreferrer" className="mt-5 inline-flex min-h-11 items-center font-semibold text-brand-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-gold-500">
                            {locale === "es" ? "Ir al portal de clientes (en inglés)" : "Open client tax intake"}
                        </a>}
                    </div>
                </section>
            </main>

            <Footer />
        </div>
        </ContactDraftNavigationProvider>
        </MetaReviewedPage>
    );
}
