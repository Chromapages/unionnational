import { createClient, type Entry, type EntrySkeletonType } from "contentful";
import type { Document } from "@contentful/rich-text-types";

export const CONTENTFUL_SPACE_ID = "uej0rcmja8qi";
export const CONTENTFUL_ENVIRONMENT = "master";

// Locale mapping: app locale → Contentful locale
export const LOCALE_MAP: Record<string, string> = {
  en: "en-US",
  es: "es-ES",
};

export const CONTENTFUL_LOCALES = ["en-US", "es-ES"] as const;
export type ContentfulLocale = (typeof CONTENTFUL_LOCALES)[number];

export type AppLocale = "en" | "es";

export function appLocaleToContentful(locale: AppLocale): ContentfulLocale {
  return LOCALE_MAP[locale] as ContentfulLocale;
}

// Delivery client
export const contentfulClient = createClient({
  space: CONTENTFUL_SPACE_ID,
  environment: CONTENTFUL_ENVIRONMENT,
  accessToken: process.env.CONTENTFUL_DELIVERY_TOKEN || "",
  host: "cdn.contentful.com",
});

// Helper: get localized field value for a given app locale
export function getLocalizedField<T>(
  field: Record<string, T> | undefined,
  locale: AppLocale,
  fallback?: T,
): T | undefined {
  const cfLocale = appLocaleToContentful(locale);
  if (!field) return fallback;
  const val = field[cfLocale] ?? field["en-US"];
  return val ?? fallback;
}

// Helper: get localized rich text field
export function getLocalizedRichText(
  field: Record<string, unknown> | undefined,
  locale: AppLocale,
): Record<string, unknown> | undefined {
  return getLocalizedField(field, locale) as Record<string, unknown> | undefined;
}

// Helper: extract array of strings from localized array field
export function getLocalizedStringArray(
  field: Record<string, string[]> | undefined,
  locale: AppLocale,
): string[] {
  const val = getLocalizedField(field, locale, []);
  return val ?? [];
}

// Helper: extract non-localized field
export function getField<T>(field: Record<string, T> | undefined): T | undefined {
  if (!field) return undefined;
  const firstValue = Object.values(field)[0];
  return firstValue as any;
}

// Re-export types for convenience
export type { Entry, EntrySkeletonType, Document };
