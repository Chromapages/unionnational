import type { Metadata } from "next";

const SITE_URL = "https://unionnationaltax.com";

export function localizedAlternates(locale: string, path: string): Metadata["alternates"] {
    return {
        canonical: `${SITE_URL}/${locale}${path}`,
        languages: {
            en: `${SITE_URL}/en${path}`,
            es: `${SITE_URL}/es${path}`,
        },
    };
}

export function articleAlternates(currentLocale: string, path: string, availableLocales: string[]): Metadata["alternates"] {
    const canonicalLocale = availableLocales.includes(currentLocale) ? currentLocale : availableLocales[0] ?? currentLocale;
    return {
        canonical: `${SITE_URL}/${canonicalLocale}${path}`,
        languages: Object.fromEntries(availableLocales.map((locale) => [locale, `${SITE_URL}/${locale}${path}`])),
    };
}
