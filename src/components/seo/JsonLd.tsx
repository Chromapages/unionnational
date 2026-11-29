import { urlFor } from "@/sanity/lib/image";

type SocialLinks = {
    linkedin?: string;
    facebook?: string;
    youtube?: string;
    instagram?: string;
    twitter?: string;
};

type SiteSettings = {
    companyName?: string;
    tagline?: string;
    phone?: string;
    logo?: unknown;
    address?: {
        street?: string;
        city?: string;
        state?: string;
        zip?: string;
    };
    socialLinks?: SocialLinks;
    priceRange?: string;
    foundingYear?: number;
    areaServed?: string[];
    sameAs?: string[];
};

type HomePageData = {
    heroSubtitle?: string;
    seo?: {
        metaDescription?: string;
    };
};

type ContactSettings = {
    heroSubtitle?: string;
    contactPhone?: string;
    contactEmail?: string;
    officeAddress?: {
        street?: string;
        city?: string;
        state?: string;
        zip?: string;
    };
    seo?: {
        metaDescription?: string;
    };
};

type TeamPageData = {
    heroSubtitle?: string;
    seo?: {
        metaDescription?: string;
    };
};

type ShopPageData = {
    heroSubtitle?: string;
    seo?: {
        metaDescription?: string;
    };
};

interface JsonLdProps {
    siteSettings?: SiteSettings;
    homePageData?: HomePageData;
    contactSettings?: ContactSettings;
    teamPageData?: TeamPageData;
    shopPageData?: ShopPageData;
}

export function JsonLd({
    siteSettings,
    homePageData,
    contactSettings,
    teamPageData,
    shopPageData,
}: JsonLdProps) {
    if (!siteSettings) return null;

    const description =
        contactSettings?.seo?.metaDescription ||
        teamPageData?.seo?.metaDescription ||
        shopPageData?.seo?.metaDescription ||
        homePageData?.seo?.metaDescription ||
        contactSettings?.heroSubtitle ||
        teamPageData?.heroSubtitle ||
        shopPageData?.heroSubtitle ||
        homePageData?.heroSubtitle ||
        siteSettings?.tagline;

    const socialLinks = siteSettings.socialLinks || {};
    const siteSameAs = siteSettings.sameAs || [];
    const sameAs = [
        ...new Set([
            socialLinks.linkedin,
            socialLinks.facebook,
            socialLinks.youtube,
            socialLinks.instagram,
            socialLinks.twitter,
            ...siteSameAs,
        ]),
    ].filter(Boolean);

    const logoUrl = siteSettings.logo ? urlFor(siteSettings.logo).width(400).height(400).url() : undefined;
    // Owner-approved public facts (TASKS WEB-INT-05); CMS contact fields are not authoritative.
    const address = { street: "287 E 950 S", city: "Orem", state: "UT", zip: "84058" };
    const hasAddress =
        address && (address.street || address.city || address.state || address.zip);

    const schema = {
        "@context": "https://schema.org",
        "@type": "AccountingService",
        name: siteSettings.companyName || "Union National Tax",
        description,
        url: "https://unionnationaltax.com",
        telephone: "+13854255410",
        email: "hello@unionnationaltax.com",
        image: logoUrl,
        priceRange: siteSettings.priceRange,
        foundingDate: siteSettings.foundingYear ? `${siteSettings.foundingYear}` : undefined,
        areaServed: siteSettings.areaServed,
        address: hasAddress
            ? {
                  "@type": "PostalAddress",
                  streetAddress: address?.street,
                  addressLocality: address?.city,
                  addressRegion: address?.state,
                  postalCode: address?.zip,
                  addressCountry: "US",
              }
            : undefined,
        sameAs: sameAs.length > 0 ? sameAs : undefined,
    };

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
        />
    );
}
