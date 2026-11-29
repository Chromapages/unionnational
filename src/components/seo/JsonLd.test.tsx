import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JsonLd } from "./JsonLd";

describe("JsonLd", () => {
    it("keeps approved public contact facts even when CMS fields conflict", () => {
        const html = renderToStaticMarkup(<JsonLd
            siteSettings={{ phone: "+18015550123", address: { street: "Wrong office", zip: "84097" } }}
            contactSettings={{ contactPhone: "+18005550123", contactEmail: "wrong@example.test", officeAddress: { city: "New York" } }}
        />);
        const content = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
        expect(JSON.parse(content!)).toMatchObject({
            telephone: "+13854255410", email: "hello@unionnationaltax.com",
            address: { streetAddress: "287 E 950 S", addressLocality: "Orem", addressRegion: "UT", postalCode: "84058" },
        });
        expect(html).not.toMatch(/Wrong office|84097|New York|wrong@example/);
    });

    it("keeps hostile CMS text inside one parseable JSON-LD script", () => {
        const companyName = '</script><script>alert("x")</script>';
        const html = renderToStaticMarkup(<JsonLd siteSettings={{ companyName }} />);
        const scripts = html.match(/<\/script>/g) ?? [];
        const content = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];

        expect(scripts).toHaveLength(1);
        expect(content).toBeDefined();
        expect(JSON.parse(content!)).toMatchObject({ name: companyName });
    });
});
