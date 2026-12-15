"use client";

import { campaignCopy, type Campaign } from "./campaigns";
import { useLocale } from "next-intl";
import { applicationUrl, applicationLabel, isGenericApplication } from "@/lib/application-link";
import { VSLHero } from "./VSLHero";
import { VSLMetricsBar } from "./VSLMetricsBar";
import { VSLHowItWorks } from "./VSLHowItWorks";
import { VSLTestimonial } from "./VSLTestimonial";
import { VSLFaq } from "./VSLFaq";
import { VSLFinalCta } from "./VSLFinalCta";
import { VSLMobileStickyBar } from "./VSLMobileStickyBar";

export interface VSLTemplateData {
  heroBadge?: string;
  badge?: string;
  heroHeadline?: string;
  heroSubheadline?: string;
  heroCtaText?: string;
  heroCtaUrl?: string;
  videoFile?: {
    asset?: {
      url?: string;
    };
  };
  videoPoster?: { asset?: { url?: string } };
  announcementText?: string;
  trustStats?: { value: string; label: string }[];
  painPoints?: { text: string }[];
  howItWorks?: { title: string; description: string; icon: string }[];
  results?: { value: string; label: string }[];
  testimonial?: {
    quote: string;
    name: string;
    company: string;
    rating?: number;
    industryBadge?: string;
    beforeAfterMetric?: string;
    beforeVal?: string;
    afterVal?: string;
    authorImage?: { asset: { url: string } };
  };
  faqs?: { question: string; answer: string }[];
  finalCtaHeadline?: string;
  finalCtaSubtext?: string;
  // Fallbacks for legacy fields
  resultsTitle?: string;
  resultsSubheadline?: string;
}

interface UnifiedVSLTemplateProps {
  data: VSLTemplateData;
  industry: Campaign;
  primaryAction?: { href: string; label: string };
}

export function UnifiedVSLTemplate({ data, industry, primaryAction }: UnifiedVSLTemplateProps) {
  const locale = useLocale();
  const applyLabel = applicationLabel(locale);
  const generic = isGenericApplication(data?.heroCtaUrl, data?.heroCtaText);
  const heroUrl = primaryAction?.href ?? (generic ? applicationUrl(locale) : data?.heroCtaUrl);
  const heroLabel = primaryAction?.label ?? (generic ? applyLabel : data?.heroCtaText);

  const copy = campaignCopy(industry, locale);

  return (
    <div className="flex flex-col min-h-screen bg-[#050A14]">
      <VSLHero
        badge={data?.heroBadge || data?.badge}
        headline={data?.heroHeadline || copy.headline}
        subheadline={data?.heroSubheadline || copy.description}
        videoUrl={data?.videoFile?.asset?.url}
        ctaText={heroLabel}
        ctaUrl={heroUrl}
        videoPoster={data?.videoPoster?.asset?.url}
      />

      {data?.trustStats?.length ? <VSLMetricsBar stats={data.trustStats} /> : null}
      {data?.howItWorks?.length ? <VSLHowItWorks steps={data.howItWorks} /> : null}
      {data?.testimonial?.quote ? <VSLTestimonial testimonial={data.testimonial} /> : null}

      <VSLFaq
        faqs={data?.faqs?.length ? data.faqs : copy.faqs}
        related={{ href: copy.path, label: copy.link }}
      />

      <VSLFinalCta
        headline={data?.finalCtaHeadline}
        subtext={data?.finalCtaSubtext}
        primaryAction={primaryAction}
      />

      <VSLMobileStickyBar
        ctaText={heroUrl ? heroLabel || (locale === "es" ? "Comenzar" : "Get Started") : applyLabel}
        ctaUrl={heroUrl || applicationUrl(locale)}
      />
    </div>
  );
}
