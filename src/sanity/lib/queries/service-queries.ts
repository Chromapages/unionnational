import { defineQuery } from 'next-sanity'

const PRICING_OFFER_FIELDS = `
  _id,
  "name": coalesce(name[$locale], name.en, name),
  slug,
  "tagline": coalesce(tagline[$locale], tagline.en, tagline),
  "price": coalesce(price[$locale], price.en, price),
  "priceNote": coalesce(priceNote[$locale], priceNote.en, priceNote),
  billingPeriod,
  displayOrder,
  "features": features[]{ "text": coalesce(@[$locale], @.en, @) }.text,
  category,
  "bestFor": coalesce(bestFor[$locale], bestFor.en, bestFor),
  "includes": coalesce(includes[$locale], includes.en, includes),
  isFeatured,
  "ctaText": coalesce(ctaText[$locale], ctaText.en, ctaText),
  ctaUrl,
  relatedService->{
    _id,
    "title": coalesce(title[$locale], title.en, title),
    slug,
    "shortDescription": coalesce(shortDescription[$locale], shortDescription.en, shortDescription),
    icon
  }
`

export const SERVICES_QUERY = defineQuery(`*[_type == "service"] | order(isPopular desc) {
  _id,
  "hasMetaLocalizedCopy": defined(title[$locale]) && defined(shortDescription[$locale]),
  "title": coalesce(title[$locale], title.en, title),
  slug,
  "shortDescription": coalesce(shortDescription[$locale], shortDescription.en, shortDescription),
  icon,
  "features": features[]{ "text": coalesce(@[$locale], @.en, @) }.text,
  category,
  "pricingOffers": pricingOffers[]->{${PRICING_OFFER_FIELDS}},
  isPopular,
  showInOutcomes,
  outcomesOrder,
  isFlagship,
  accentColor,
  "keyBenefit": coalesce(keyBenefit[$locale], keyBenefit.en, keyBenefit),
  "faq": faq[]{
    "question": coalesce(question[$locale], question.en, question),
    "answer": coalesce(answer[$locale], answer.en, answer)
  }
}`)

export const SERVICE_QUERY = defineQuery(`*[_type == "service" && slug.current == $slug][0] {
  _id,
  "title": coalesce(title[$locale], title.en, title),
  slug,
  "shortDescription": coalesce(shortDescription[$locale], shortDescription.en, shortDescription),
  "heroHeadline": coalesce(heroHeadline[$locale], heroHeadline.en, heroHeadline),
  heroCta {
    "label": coalesce(label[$locale], label.en, label),
    href
  },
  heroSecondaryCta {
    "label": coalesce(label[$locale], label.en, label),
    anchorTarget
  },
  icon,
  "features": features[]{ "text": coalesce(@[$locale], @.en, @) }.text,
  category,
  "pricingOffers": pricingOffers[]->{${PRICING_OFFER_FIELDS}},
  isPopular,
  accentColor,
  "keyBenefit": coalesce(keyBenefit[$locale], keyBenefit.en, keyBenefit),
  "faq": faq[]{
    "question": coalesce(question[$locale], question.en, question),
    "answer": coalesce(answer[$locale], answer.en, answer)
  }
}`)

export const SERVICE_PAGE_QUERY = defineQuery(`*[_type == "servicePage" && slug.current == $slug][0] {
  _id,
  "title": coalesce(title[$locale], title.en, title),
  slug,
  canonicalPath,
  accentColor,
  "service": service->{_id, "catalogSlug": slug.current},
  hero {
    "eyebrow": coalesce(eyebrow[$locale], eyebrow.en, eyebrow),
    "headline": coalesce(headline[$locale], headline.en, headline),
    "highlight": coalesce(highlight[$locale], highlight.en, highlight),
    "subheadline": coalesce(subheadline[$locale], subheadline.en, subheadline),
    primaryCta { "label": coalesce(label[$locale], label.en, label), href },
    secondaryCta { "label": coalesce(label[$locale], label.en, label), href }
  },
  eligibility {
    "eyebrow": coalesce(eyebrow[$locale], eyebrow.en, eyebrow),
    "heading": coalesce(heading[$locale], heading.en, heading),
    "description": coalesce(description[$locale], description.en, description),
    "badge": coalesce(badge[$locale], badge.en, badge),
    "items": items[]{"value": coalesce(@[$locale], @.en, @)}.value,
    primaryGroup {
      "heading": coalesce(heading[$locale], heading.en, heading),
      "items": items[]{"value": coalesce(@[$locale], @.en, @)}.value
    },
    secondaryGroup {
      "heading": coalesce(heading[$locale], heading.en, heading),
      "items": items[]{"value": coalesce(@[$locale], @.en, @)}.value
    },
    "disqualifierHeading": coalesce(disqualifierHeading[$locale], disqualifierHeading.en, disqualifierHeading),
    "disqualifier": coalesce(disqualifier[$locale], disqualifier.en, disqualifier),
    cta {
      "label": coalesce(label[$locale], label.en, label),
      href,
      "microcopy": coalesce(microcopy[$locale], microcopy.en, microcopy)
    }
  },
  comparison {
    "eyebrow": coalesce(eyebrow[$locale], eyebrow.en, eyebrow),
    "heading": coalesce(heading[$locale], heading.en, heading),
    "description": coalesce(description[$locale], description.en, description),
    "withoutLabel": coalesce(withoutLabel[$locale], withoutLabel.en, withoutLabel),
    "withLabel": coalesce(withLabel[$locale], withLabel.en, withLabel),
    "pairs": pairs[]{
      "category": coalesce(category[$locale], category.en, category),
      "problem": coalesce(problem[$locale], problem.en, problem),
      "solution": coalesce(solution[$locale], solution.en, solution),
      "outcome": coalesce(outcome[$locale], outcome.en, outcome)
    },
    "conclusion": coalesce(conclusion[$locale], conclusion.en, conclusion),
    "linkLabel": coalesce(linkLabel[$locale], linkLabel.en, linkLabel),
    href
  },
  process {
    "eyebrow": coalesce(eyebrow[$locale], eyebrow.en, eyebrow),
    "heading": coalesce(heading[$locale], heading.en, heading),
    "description": coalesce(description[$locale], description.en, description),
    "steps": steps[]{
      "title": coalesce(title[$locale], title.en, title),
      "duration": coalesce(duration[$locale], duration.en, duration),
      "description": coalesce(description[$locale], description.en, description)
    }
  },
  included {
    "eyebrow": coalesce(eyebrow[$locale], eyebrow.en, eyebrow),
    "heading": coalesce(heading[$locale], heading.en, heading),
    "description": coalesce(description[$locale], description.en, description),
    "items": items[]{"value": coalesce(@[$locale], @.en, @)}.value,
    "pricingOffers": pricingOffers[]->{${PRICING_OFFER_FIELDS}}
  },
  video {
    "eyebrow": coalesce(eyebrow[$locale], eyebrow.en, eyebrow),
    "heading": coalesce(heading[$locale], heading.en, heading),
    "description": coalesce(description[$locale], description.en, description),
    url,
    "posterUrl": poster.asset->url,
    "posterAlt": coalesce(poster.alt[$locale], poster.alt.en, poster.alt),
    captionsUrl,
    "caption": coalesce(caption[$locale], caption.en, caption)
  },
  faqSection {
    "heading": coalesce(heading[$locale], heading.en, heading),
    "items": items[]{
      "question": coalesce(question[$locale], question.en, question),
      "answer": coalesce(answer[$locale], answer.en, answer)
    }
  },
  closing {
    "heading": coalesce(heading[$locale], heading.en, heading),
    "description": coalesce(description[$locale], description.en, description),
    "label": coalesce(label[$locale], label.en, label),
    href
  },
  seo {
    "metaTitle": coalesce(metaTitle[$locale], metaTitle.en, metaTitle),
    "metaDescription": coalesce(metaDescription[$locale], metaDescription.en, metaDescription),
    openGraphImage,
    "keywords": keywords[]{"value": coalesce(@[$locale], @.en, @)}.value,
    canonicalUrl,
    noIndex,
    structuredDataType
  }
}`)

export const SERVICE_PAGE_SLUGS_QUERY = defineQuery(`*[_type == "servicePage" && defined(slug.current)]{slug}`)

export const SERVICES_PAGE_QUERY = defineQuery(`
  * [_type == "servicesPage"][0]{
    "heroTitle": coalesce(heroTitle[$locale], heroTitle.en, heroTitle),
    "heroSubtitle": coalesce(heroSubtitle[$locale], heroSubtitle.en, heroSubtitle),
    "heroBadge": coalesce(heroBadge[$locale], heroBadge.en, heroBadge),
    "ctaTitle": coalesce(ctaTitle[$locale], ctaTitle.en, ctaTitle),
    "ctaSubtitle": coalesce(ctaSubtitle[$locale], ctaSubtitle.en, ctaSubtitle),
    "ctaButtonText": coalesce(ctaButtonText[$locale], ctaButtonText.en, ctaButtonText),
    ctaButtonUrl,
    ctaBackgroundImage {
      asset->,
      "alt": coalesce(alt[$locale], alt.en, alt)
    }
}
`)

export const PRICING_TIERS_QUERY = defineQuery(`
  *[_type == "pricingTier"] | order(displayOrder asc){${PRICING_OFFER_FIELDS}}
`)

export const PRICING_PAGE_QUERY = defineQuery(`
  *[_type == "pricingPage" && count(*[_type == "pricingPage"]) == 1][0]{
    _id,
    hero {
      "heading": coalesce(heading[$locale], heading.en, heading),
      "description": coalesce(description[$locale], description.en, description)
    },
    "offers": offers[]->{${PRICING_OFFER_FIELDS}},
    "irsReviewOffer": irsReviewOffer->{${PRICING_OFFER_FIELDS}},
    faq {
      "heading": coalesce(heading[$locale], heading.en, heading),
      "items": items[]{
        "question": coalesce(question[$locale], question.en, question),
        "answer": coalesce(answer[$locale], answer.en, answer)
      }
    },
    closing {
      "heading": coalesce(heading[$locale], heading.en, heading),
      "description": coalesce(description[$locale], description.en, description),
      "label": coalesce(label[$locale], label.en, label),
      href
    },
    seo {
      "metaTitle": coalesce(metaTitle[$locale], metaTitle.en, metaTitle),
      "metaDescription": coalesce(metaDescription[$locale], metaDescription.en, metaDescription),
      openGraphImage,
      "keywords": keywords[]{"value": coalesce(@[$locale], @.en, @)}.value,
      canonicalUrl,
      noIndex,
      structuredDataType
    }
  }
`)
