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

/**
 * Alternates for content that does not exist in every locale, such as blog posts
 * without a Spanish translation. `languages` only lists locales where the content
 * is actually available, and the canonical falls back to English when the current
 * locale is not one of them.
 */
export function articleAlternates(currentLocale: string, path: string, availableLocales: string[] = ["en", "es"]): Metadata["alternates"] {
    const canonicalLocale = availableLocales.includes(currentLocale) ? currentLocale : "en";
    return {
        canonical: `${SITE_URL}/${canonicalLocale}${path}`,
        languages: Object.fromEntries(availableLocales.map((locale) => [locale, `${SITE_URL}/${locale}${path}`])),
    };
}
