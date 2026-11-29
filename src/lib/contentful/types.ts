// Contentful content model types for Union National Tax migration
// These match the 8 content models created in space uej0rcmja8qi

import type { Entry, EntrySkeletonType } from "contentful";
import type { Document as RichTextDocument } from "@contentful/rich-text-types";

// Base types
export interface ContentfulAsset {
  sys: {
    id: string;
    url?: string;
  };
  fields: {
    title: { [key: string]: string };
    description?: { [key: string]: string };
    file?: { [key: string]: { url: string; fileName: string; contentType: string } };
  };
}

// --- SiteSettings ---
export interface SiteSettingsFields {
  siteName: { [key: string]: string };
  baseUrl: { [key: string]: string };
  primaryNav: { [key: string]: RichTextDocument };
  footerNav: { [key: string]: RichTextDocument };
  socialLinks: { [key: string]: string[] };
  defaultLocale: { [key: string]: string };
  seoTitle: { [key: string]: string };
  seoDescription: { [key: string]: string };
}
export type SiteSettingsEntry = Entry<EntrySkeletonType> & {
  fields: SiteSettingsFields;
};

// --- Page ---
export interface PageFields {
  slug: { [key: string]: string };
  title: { [key: string]: string };
  heroHeadline: { [key: string]: string };
  heroSubheadline: { [key: string]: string };
  heroCTAText: { [key: string]: string };
  heroCTALink: { [key: string]: string };
  sections: { [key: string]: RichTextDocument };
  ctaText?: { [key: string]: string };
  ctaLink?: { [key: string]: string };
  seoTitle: { [key: string]: string };
  seoDescription: { [key: string]: string };
}
export type PageEntry = Entry<EntrySkeletonType> & {
  fields: PageFields;
};

// --- Service ---
export interface ServiceFields {
  slug: { [key: string]: string };
  name: { [key: string]: string };
  shortDescription: { [key: string]: string };
  fullDescription: { [key: string]: RichTextDocument };
  features: { [key: string]: string[] };
  primaryCtaText: { [key: string]: string };
  primaryCtaLink: { [key: string]: string };
  secondaryCtaText?: { [key: string]: string };
  secondaryCtaLink?: { [key: string]: string };
  category?: { [key: string]: string };
  seoTitle: { [key: string]: string };
  seoDescription: { [key: string]: string };
}
export type ServiceEntry = Entry<EntrySkeletonType> & {
  fields: ServiceFields;
};

// --- Industry ---
export interface IndustryFields {
  slug: { [key: string]: string };
  name: { [key: string]: string };
  shortDescription: { [key: string]: string };
  fullDescription: { [key: string]: RichTextDocument };
  primaryCtaText: { [key: string]: string };
  primaryCtaLink: { [key: string]: string };
  ctaText?: { [key: string]: string };
  ctaLink?: { [key: string]: string };
  seoTitle: { [key: string]: string };
  seoDescription: { [key: string]: string };
}
export type IndustryEntry = Entry<EntrySkeletonType> & {
  fields: IndustryFields;
};

// --- BlogPost ---
export interface BlogPostFields {
  slug: { [key: string]: string };
  title: { [key: string]: string };
  excerpt: { [key: string]: string };
  body: { [key: string]: RichTextDocument };
  authorName?: { [key: string]: string };
  publishedAt: { [key: string]: string };
  seoTitle: { [key: string]: string };
  seoDescription: { [key: string]: string };
}
export type BlogPostEntry = Entry<EntrySkeletonType> & {
  fields: BlogPostFields;
};

// --- Testimonial ---
export interface TestimonialFields {
  name: { [key: string]: string };
  quote: { [key: string]: string };
  source?: { [key: string]: string };
  rating?: { [key: string]: number };
  featured?: { [key: string]: boolean };
  seoTitle?: { [key: string]: string };
}
export type TestimonialEntry = Entry<EntrySkeletonType> & {
  fields: TestimonialFields;
};

// --- Product ---
export interface ProductFields {
  slug: { [key: string]: string };
  title: { [key: string]: string };
  shortDescription: { [key: string]: string };
  fullDescription: { [key: string]: RichTextDocument };
  price: { [key: string]: number };
  pageCount?: { [key: string]: number };
  publisher?: { [key: string]: string };
  rating?: { [key: string]: number };
  isFeatured?: { [key: string]: boolean };
  coverImage?: { [key: string]: ContentfulAsset };
  editions: { [key: string]: string[] };
  relatedProducts?: { [key: string]: ProductEntry[] };
  relatedServices?: { [key: string]: ServiceEntry[] };
  seoTitle: { [key: string]: string };
  seoDescription: { [key: string]: string };
}
export type ProductEntry = Entry<EntrySkeletonType> & {
  fields: ProductFields;
};

// --- CaseStudy ---
export interface CaseStudyFields {
  slug: { [key: string]: string };
  clientName: { [key: string]: string };
  summary: { [key: string]: string };
  story: { [key: string]: RichTextDocument };
  results: { [key: string]: string[] };
  ctaText?: { [key: string]: string };
  ctaLink?: { [key: string]: string };
  seoTitle: { [key: string]: string };
  seoDescription: { [key: string]: string };
}
export type CaseStudyEntry = Entry<EntrySkeletonType> & {
  fields: CaseStudyFields;
};
