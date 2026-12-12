import type { StructureResolver } from 'sanity/structure'

// https://www.sanity.io/docs/structure-builder-cheat-sheet
export const structure: StructureResolver = (S) =>
  S.list()
    .title('Content')
    .items([
      S.documentTypeListItem('service').title('Services'),
      S.documentTypeListItem('servicePage').title('Service Pages'),
      S.documentTypeListItem('serviceArea').title('Areas We Serve'),
      S.documentTypeListItem('testimonial').title('Testimonials'),
      S.documentTypeListItem('faq').title('FAQs'),
      S.documentTypeListItem('caseStudy').title('Case Studies'),
      S.documentTypeListItem('pricingTier').title('Pricing Tiers'),
      S.divider(),
      S.listItem()
        .title('Authority Hub')
        .child(
          S.list()
            .title('Hub Content')
            .items([
              S.documentTypeListItem('playbook').title('Playbooks'),
              S.documentTypeListItem('playbookChapter').title('Playbook Chapters'),
              S.documentTypeListItem('industryVertical').title('Industry Verticals'),
              S.documentTypeListItem('comparisonTable').title('Comparison Tables'),
            ])
        ),
      S.divider(),
      S.listItem()
        .title('Pages')
        .child(
          S.list()
            .title('Page Content')
            .items([
              // Resolve the editor-owned record by type; do not fabricate a singleton document ID.
              S.documentTypeListItem('pricingPage').title('Pricing Page'),
              S.listItem()
                .title('Home Page')
                .child(
                  S.document()
                    .schemaType('homePage')
                    .documentId('homePage')
                ),
              S.listItem()
                .title('About Page')
                .child(
                  S.document()
                    .schemaType('aboutPage')
                    .documentId('aboutPage')
                ),
              S.listItem()
                .title('Services Page')
                .child(
                  S.document()
                    .schemaType('servicesPage')
                    .documentId('servicesPage')
                ),
              S.listItem()
                .title('Team Page')
                .child(
                  S.document()
                    .schemaType('teamPage')
                    .documentId('teamPage')
                ),
              S.listItem()
                .title('Legal Pages')
                .child(S.documentTypeList('legalPage').title('Legal Pages')),
            ])
        ),
      S.divider(),
      S.listItem()
        .title('Shop')
        .child(
          S.list()
            .title('Shop Content')
            .items([
              S.listItem()
                .title('Settings')
                .child(
                  S.document()
                    .schemaType('shopSettings')
                    .documentId('shopSettings')
                ),
              S.documentTypeListItem('product').title('Products'),
              S.documentTypeListItem('stripeWebhookIdempotency').title('Fulfillment Recovery'),
            ])
        ),
      S.divider(),
      S.listItem()
        .title('Blog')
        .child(
          S.list()
            .title('Blog Content')
            .items([
              S.listItem()
                .title('Settings')
                .child(
                  S.document()
                    .schemaType('blogSettings')
                    .documentId('blogSettings')
                ),
              S.documentTypeListItem('blogPost').title('All Posts'),
              S.documentTypeListItem('blogCategory').title('Categories'),
            ])
        ),
      S.divider(),
      S.listItem()
        .title('Global Settings')
        .child(
          S.list()
            .title('Global Settings')
            .items([
              S.listItem()
                .title('Site Settings')
                .child(
                  S.document()
                    .schemaType('siteSettings')
                    .documentId('siteSettings')
                ),
              S.listItem()
                .title('Contact Settings')
                .child(
                  S.document()
                    .schemaType('contactSettings')
                    .documentId('contactSettings')
                ),
            ])
        ),
      S.documentTypeListItem('teamMember').title('Team Members'),
      S.divider(),
      ...S.documentTypeListItems().filter((item) => {
        const id = item.getId();
        if (!id) return false;
        
        const hiddenTypes = [
          'teamPage', 'teamMember', 'blogPost', 'blogCategory', 'blogSettings', 
          'service', 'servicePage', 'serviceArea', 'product', 'shopSettings', 'siteSettings', 'testimonial',
          'faq', 'homePage', 'aboutPage', 'servicesPage', 'contactSettings', 
          'caseStudy', 'pricingTier', 'pricingPage', 'legalPage', 'playbook', 'playbookChapter',
          'industryVertical', 'comparisonTable', 'stripeWebhookIdempotency'
        ];
        
        return !hiddenTypes.includes(id);
      }),
    ])
