export function LocalBusinessSchema() {
    const schema = {
        "@context": "https://schema.org",
        "@type": "AccountingService",
        "name": "Union National Tax",
        "image": "https://unionnationaltax.com/logo.png",
        "description": "Specialized tax strategy and S-Corp management for contractors and small business owners.",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": "287 E 950 S",
            "addressLocality": "Orem",
            "addressRegion": "UT",
            "postalCode": "84058",
            "addressCountry": "US"
        },
        "url": "https://unionnationaltax.com",
        "telephone": "+13854255410",
        "email": "hello@unionnationaltax.com",
        "priceRange": "$$",
        "sameAs": [
            "https://www.linkedin.com/company/union-national-tax",
            "https://www.facebook.com/unionnationaltax"
        ]
    };

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
    );
}
