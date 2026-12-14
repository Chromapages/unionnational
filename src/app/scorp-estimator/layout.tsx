// src/app/scorp-estimator/layout.tsx
import { NextIntlClientProvider } from "next-intl";
import { getSiteSettings } from "@/sanity/lib/getSiteSettings";
import { getMetaClientConfig } from "@/lib/analytics/meta-config";
import { MetaTrackingProvider } from "@/components/seo/MetaReviewedBoundary";
import english from "@/messages/en.json";
import type { Metadata } from "next";
import { inter, outfit } from "@/lib/fonts";
import "@/styles/globals.css";
import { headers } from "next/headers";
import { CspNonceProvider } from "@/components/security/CspNonceProvider";
import { TrackingPreferences, TrackingPreferencesGuard } from "@/components/privacy/TrackingPreferences";
import { OptionalTrackingBoundary } from "@/components/privacy/OptionalTrackingBoundary";

export const metadata: Metadata = {
    metadataBase: new URL("https://unionnationaltax.com"),
};

export default async function SCorpEstimatorLayout({ children }: { children: React.ReactNode }) {
    const nonce = (await headers()).get("x-nonce") || undefined;
    const config = getMetaClientConfig();
    const forms = config?.publicFormLeads && (await getSiteSettings("en"))?.seo?.noIndex !== true ? config : null;
    return (
        <html lang="en" className="scroll-smooth" suppressHydrationWarning>
            <body className={`${inter.variable} ${outfit.variable} font-body antialiased`} suppressHydrationWarning>
                <CspNonceProvider nonce={nonce}>
                    <OptionalTrackingBoundary>{children}</OptionalTrackingBoundary>
                    <footer className="border-t border-white/10 bg-[#071d1a] px-5 py-4 text-center">
                        {forms ? (
                            <NextIntlClientProvider locale="en" messages={{ MetaConsent: english.MetaConsent }}>
                                <MetaTrackingProvider config={forms}>
                                    <TrackingPreferences />
                                    <TrackingPreferencesGuard />
                                </MetaTrackingProvider>
                            </NextIntlClientProvider>
                        ) : <><TrackingPreferences /><TrackingPreferencesGuard /></>}
                    </footer>
                </CspNonceProvider>
            </body>
        </html>
    );
}
