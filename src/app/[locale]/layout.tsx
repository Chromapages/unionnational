import type { Metadata, Viewport } from "next";
import { inter, outfit } from "@/lib/fonts";
import "@/styles/globals.css";
import { LocalBusinessSchema } from "@/components/seo/LocalBusinessSchema";
import { ChatWidget } from "@/components/ChatWidget";
import { ThemeProvider } from "@/lib/theme/ThemeProvider";
import { getSiteSettings } from "@/sanity/lib/getSiteSettings";
import { urlFor } from "@/sanity/lib/image";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { MetaTrackingProvider } from "@/components/seo/MetaReviewedBoundary";
import { ProgressBar } from "@/components/ProgressBar";
import { SanityLive } from "@/sanity/lib/live";
import { SkipLink } from "@/components/layout/SkipLink";
import { headers } from "next/headers";
import { CspNonceProvider } from "@/components/security/CspNonceProvider";
import { TrackingPreferencesGuard } from "@/components/privacy/TrackingPreferences";
import { OptionalTrackingBoundary } from "@/components/privacy/OptionalTrackingBoundary";
import { Ga4Boundary } from "@/components/analytics/Ga4Boundary";
import { Ga4Tracking } from "@/components/analytics/Ga4Tracking";
import { getGa4ClientConfig } from "@/lib/analytics/ga4-config";
import { getMetaClientConfig } from "@/lib/analytics/meta-config";
import { CookieConsentBanner } from "@/components/privacy/CookieConsentBanner";
import { TooltipProvider } from "@/components/ui/Tooltip";
import englishMessages from "@/messages/en.json";
import spanishMessages from "@/messages/es.json";

const baseUrl = "https://unionnationaltax.com";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0D2E2B",
};

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const params = await props.params;
  const locale = params.locale;
  const siteSettings = await getSiteSettings(locale);
  const seo = siteSettings?.seo;
  const index = seo?.noIndex !== true;
  const brandMessages = locale === "es" ? spanishMessages : englishMessages;
  const companyName = siteSettings?.companyName || brandMessages.Header.defaultCompanyName;
  const metaTitle = seo?.metaTitle || companyName;
  const metaDescription =
    seo?.metaDescription ||
    brandMessages.ConsumerHome.seo.description;
  const ogImage = seo?.openGraphImage
    ? urlFor(seo.openGraphImage).width(1200).height(630).url()
    : "/images/og-default.png";

  return {
    metadataBase: new URL(baseUrl),
    manifest: "/manifest.webmanifest",
    title: metaTitle,
    description: metaDescription,
    openGraph: {
      siteName: companyName,
      locale: locale === "es" ? "es_ES" : "en_US",
      type: "website",
      title: metaTitle,
      description: metaDescription,
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: metaTitle,
      description: metaDescription,
      images: [ogImage],
    },
    robots: {
      index,
      follow: index,
      googleBot: {
        index,
        follow: index,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    icons: {
      icon: [
        { url: "/favicon.ico", type: "image/x-icon" },
        { url: "/icon.png", type: "image/png", sizes: "320x320" },
      ],
      shortcut: "/favicon.ico",
      apple: [{ url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" }],
    },
  };
}

export default async function RootLayout(props: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  const locale = params.locale;

  const messages = await getMessages();
  // Per-request nonces require dynamic rendering; child routes must not enumerate
  // static params (which also races Next's development prerender-manifest writes).
  const nonce = (await headers()).get("x-nonce") || undefined;
  const t = await getTranslations({ locale, namespace: "Header" });
  const configuredMeta = getMetaClientConfig();
  const metaConfig = configuredMeta && (await getSiteSettings(locale))?.seo?.noIndex !== true ? configuredMeta : null;

  return (
    <html lang={locale} className="scroll-smooth" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <meta name="facebook-domain-verification" content="acir8cv7c8bn7yqmfh3h7zw2tph8e1" />
      </head>
      <body
        className={`${inter.variable} ${outfit.variable} font-body antialiased selection:bg-gold-500 selection:text-white overflow-x-clip`}
        suppressHydrationWarning
      >
        <SkipLink label={t("skipToContent")} />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <CspNonceProvider nonce={nonce}>
          <ThemeProvider>
          <MetaTrackingProvider config={metaConfig}>
            <TooltipProvider>
              <Ga4Boundary locale={locale}><OptionalTrackingBoundary locale={locale}>{props.children}</OptionalTrackingBoundary></Ga4Boundary>
            </TooltipProvider>
            <Ga4Tracking config={getGa4ClientConfig()} nonce={nonce} locale={locale} />
            <ChatWidget />
            <ProgressBar />
            <SanityLive />
            <TrackingPreferencesGuard />
            <CookieConsentBanner />
          </MetaTrackingProvider>
          </ThemeProvider>
          </CspNonceProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
