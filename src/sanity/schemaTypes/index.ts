import { type SchemaTypeDefinition } from 'sanity'
import { teamMember } from './teamMember'
import { teamPage } from './teamPage'
import { blogPost } from './blogPost'
import { blogCategory } from './blogCategory'
import { blogSettings } from './blogSettings'
import { service } from './service'
import { servicePage } from './servicePage'
import { serviceArea } from './serviceArea'
import { product } from './product'
import { shopSettings } from './shopSettings'
import { siteSettings } from './siteSettings'
import { testimonial } from './testimonial'
import { faq } from './faq'
import { homePage } from './homePage'
import { aboutPage } from './aboutPage'
import { contactSettings } from './contactSettings'
import { servicesPage } from './servicesPage'
import { caseStudy } from './caseStudy'
import { pricingTier } from './pricingTier'
import { pricingPage } from './pricingPage'
import { legalPage } from './legalPage'
import { vslPage } from './vslPage'
import { seo } from './seo'
import { localizedString } from './localizedString'
import { localizedText } from './localizedText'
import { localizedBlock } from './localizedBlock'
import { playbook } from './playbook'
import { playbookChapter } from './playbookChapter'
import { industryVertical } from './industryVertical'
import { comparisonTable } from './comparisonTable'
import { resourcesPage } from './resourcesPage'
import { stripeWebhookIdempotency } from './stripeWebhookIdempotency'

export const schema: { types: SchemaTypeDefinition[] } = {
  types: [
    seo,
    teamMember,
    teamPage,
    blogPost,
    blogCategory,
    blogSettings,
    service,
    servicePage,
    serviceArea,
    product,
    shopSettings,
    siteSettings,
    testimonial,
    faq,
    homePage,
    aboutPage,
    contactSettings,
    servicesPage,
    caseStudy,
    pricingTier,
    pricingPage,
    legalPage,
    vslPage,
    localizedString,
    localizedText,
    localizedBlock,
    playbook,
    playbookChapter,
    industryVertical,
    comparisonTable,
    resourcesPage,
    stripeWebhookIdempotency,
  ],
}
