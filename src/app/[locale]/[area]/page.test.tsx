import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AreaTranslation } from "@/components/areas/AreaLanguage";
import type { Area } from "@/lib/areas";
import { defaultOffice } from "@/lib/office";
import AreaPage, { generateMetadata } from "./page";

const source = vi.hoisted(() => ({ getAreas: vi.fn(), previewAreas: false }));
vi.mock("@/sanity/lib/serviceAreas", () => source);
vi.mock("@/sanity/lib/live", () => ({
    sanityFetch: async () => ({ data: {
        contactDetailsVerified: true, phone: "invalid",
        address: { street: "Fake office", city: "Lehi", state: "UT", zip: "84043" },
    } }),
}));
vi.mock("@/sanity/lib/image", () => ({}));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));
vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => null }));
vi.mock("@/components/layout/HeaderWrapper", () => ({
    HeaderWrapper: () => <AreaTranslation.Consumer>{url =>
        url && <a href={url.href}>{url.directoryFallback ? "Area directory" : "Translation"}</a>
    }</AreaTranslation.Consumer>,
}));

const en: Area = {
    key: "lehi", kind: "city", locale: "en", slug: "tax-services-lehi",
    name: "Lehi", county: "Utah County", title: "Lehi taxes", description: "Lehi tax help",
    heading: "Tax help in Lehi", intro: "For business owners", localHeading: "Local help",
    localText: "Serving Lehi", nearby: ["provo"], cities: [],
    faqs: [{ question: "Where?", answer: "Orem" }],
};
const es: Area = {
    ...en, locale: "es", county: "Condado de Utah", slug: "servicios-de-impuestos-lehi", title: "Impuestos en Lehi",
    description: "Ayuda fiscal", heading: "Ayuda fiscal en Lehi",
};
const provo = { ...en, key: "provo", name: "Provo", slug: "tax-services-provo", nearby: [] };
const props = (locale: string, area: string) => ({ params: Promise.resolve({ locale, area }) });
const languages = { en: "/en/tax-services-lehi", es: "/es/servicios-de-impuestos-lehi" };

describe("localized service areas", () => {
    beforeEach(() => {
        source.previewAreas = false;
        source.getAreas.mockClear().mockResolvedValue([en, es, provo]);
    });

    it.each([en, es])("links the $locale page and metadata to the matching translation", async area => {
        const request = props(area.locale, area.slug);
        const spanish = area.locale === "es";
        expect(await generateMetadata(request)).toMatchObject({
            title: area.title, description: area.description,
            alternates: { canonical: languages[area.locale], languages },
            openGraph: { url: languages[area.locale] },
        });
        const { container } = render(await AreaPage(request));
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(area.heading);
        expect(screen.getByRole("heading", { name: spanish ? "Conoce a Jason Astwood, EA" : "Meet Jason Astwood, EA" })).toBeVisible();
        expect(screen.getByRole("img", { name: "Jason Astwood" })).toHaveAttribute("src", expect.stringContaining("a04e33f"));
        expect(screen.getByRole("link", { name: /Evergreen Awards.*2025/ })).toHaveAttribute("href", expect.stringContaining("evergreenawards.com/awards/"));
        expect(screen.getByRole("link", { name: /Google.*100/ })).toHaveAttribute("href", expect.stringContaining("query_place_id="));
        expect(screen.getByText("Translation")).toHaveAttribute("href", spanish ? languages.en : languages.es);
        expect(container.querySelector(`a[href="/${area.locale}/book"]`)).toHaveTextContent(spanish ? "Reserva una llamada de estrategia" : "Book a strategy call");
        expect(container.querySelector('a[href="/en/tax-services-provo"]') !== null).toBe(!spanish);
        expect(screen.queryByText("USA News")).not.toBeInTheDocument();
        const office = defaultOffice(area.locale);
        expect(container.querySelector("address")).toHaveTextContent(office.address);
        expect(screen.getByText(office.phone)).toHaveAttribute("href", office.phoneHref);
        expect(container).toHaveTextContent(office.hours);
        const schema = container.querySelector('script[type="application/ld+json"]');
        expect(JSON.parse(schema!.textContent!)).toMatchObject({
            areaServed: ["Lehi"], address: { addressLocality: "Orem" }, telephone: office.phoneHref.slice(4),
        });
    });

    it.each(["lehi", "herriman", "eagle-mountain", "highland-alpine"])(
        "offers the Spanish directory without a false translation for %s", async key => {
            const slug = "tax-services-" + key;
            source.getAreas.mockResolvedValue([{ ...en, key, slug }, { ...es, key: "west-jordan", slug: "servicios-de-impuestos-west-jordan" }]);
            const request = props("en", slug);
            expect((await generateMetadata(request)).alternates?.languages).toEqual({ en: "/en/" + slug });
            render(await AreaPage(request));
            expect(screen.getByText("Area directory")).toHaveAttribute("href", "/es/areas-de-servicio");
            expect(screen.queryByText("Translation")).toBeNull();
        }
    );

    it("omits the fallback when there are no published destination pages", async () => {
        source.getAreas.mockResolvedValue([en]);
        render(await AreaPage(props("en", en.slug)));
        expect(screen.queryByText("Area directory")).toBeNull();
        expect(screen.queryByText("Translation")).toBeNull();
    });

    it("removes withdrawn links and alternate metadata even when another English page remains", async () => {
        source.getAreas.mockResolvedValue([es, provo]);
        const request = props("es", es.slug);
        expect((await generateMetadata(request)).alternates?.languages).toEqual({ es: languages.es });
        render(await AreaPage(request));
        expect(screen.queryByText("Translation")).toBeNull();
        expect(screen.getByText("Area directory")).toHaveAttribute("href", "/en/areas-we-serve");
        expect(screen.queryByText("Provo")).toBeNull();
        await expect(AreaPage(props("en", en.slug))).rejects.toThrow("404");
        await expect(generateMetadata(props("en", en.slug))).rejects.toThrow("404");
    });

    it.each([["fr", en.slug], ["es", en.slug], ["en", "areas-de-servicio"]])(
        "rejects /%s/%s before querying content", async (locale, slug) => {
            const request = props(locale, slug);
            await expect(AreaPage(request)).rejects.toThrow("404");
            await expect(generateMetadata(request)).rejects.toThrow("404");
            expect(source.getAreas).not.toHaveBeenCalled();
        },
    );

    it.each([en, es])("shows $locale county cities, resources and available nearby pages", async area => {
        const spanish = area.locale === "es";
        const slug = spanish ? "servicios-de-impuestos-utah" : "tax-services-utah";
        const industry = { path: "/industries/construction", label: "Construction" };
        const resource = { url: "https://www.utah.gov/", label: "Utah.gov" };
        source.getAreas.mockResolvedValue([area, {
            ...area, slug, kind: "county", key: "utah", name: area.county,
            cities: ["Lehi", "Provo"], nearby: ["lehi", "provo"],
            resource, industry: spanish ? undefined : industry,
        }]);
        render(await AreaPage(props(area.locale, slug)));
        expect(screen.getByRole("heading", { name: spanish ? "Ciudades que atendemos" : "Cities we serve" })).toBeVisible();
        expect(screen.getByText("Lehi, Provo")).toBeVisible();
        expect(screen.getByRole("heading", { name: spanish ? "Áreas cercanas" : "Nearby areas" })).toBeVisible();
        expect(screen.getByText("Lehi")).toHaveAttribute("href", languages[area.locale]);
        expect(screen.getByText(resource.label)).toHaveAttribute("href", resource.url);
        if (spanish) expect(screen.queryByText(industry.label)).toBeNull();
        else expect(screen.getByText(industry.label)).toHaveAttribute("href", "/en/industries/construction");
    });

    it.each([
        ["en", "areas-we-serve", "Areas we serve in Utah", /Find tax services/],
        ["es", "areas-de-servicio", "Áreas de servicio en Utah", /Encuentra los servicios/],
    ] as const)("groups the %s directory by county and hides it after withdrawal", async (locale, slug, title, description) => {
        const request = props(locale, slug);
        const directories = { en: "/en/areas-we-serve", es: "/es/areas-de-servicio" };
        expect(await generateMetadata(request)).toMatchObject({
            title, description: expect.stringMatching(description),
            alternates: { canonical: directories[locale], languages: directories },
        });
        render(await AreaPage(request));
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
        const county = locale === "es" ? "Condado de Utah" : "Utah County";
        const heading = screen.getByRole("heading", { name: county });
        expect(screen.getByRole("link", { name: county })).toHaveAttribute("href", "#" + heading.parentElement!.id);
        expect(screen.queryByRole("link", { name: /Salt Lake/ })).toBeNull();
        expect(screen.getByRole("link", { name: /Orem/ })).toHaveAttribute("href", "#orem-office");
        expect(document.getElementById("orem-office")).toHaveTextContent(defaultOffice(locale).address);
        expect(screen.getByText("Lehi")).toHaveAttribute("href", languages[locale]);
        if (locale === "en") expect(screen.getByText("Provo")).toHaveAttribute("href", "/en/tax-services-provo");
        else expect(screen.queryByText("Provo")).toBeNull();
        expect(screen.getByText("Translation")).toHaveAttribute("href", locale === "en" ? directories.es : directories.en);
        source.getAreas.mockResolvedValue([locale === "en" ? es : en]);
        await expect(AreaPage(request)).rejects.toThrow("404");
        await expect(generateMetadata(request)).rejects.toThrow("404");
    });

    it.each([en, es])("labels $locale previews and excludes them from indexing", async area => {
        source.previewAreas = true;
        const request = props(area.locale, area.slug);
        const metadata = await generateMetadata(request);
        expect(metadata.robots).toEqual({ index: false, follow: false });
        expect(metadata.alternates).toBeUndefined();
        render(await AreaPage(request));
        expect(screen.getByText(area.locale === "es" ? /Vista previa privada/ : /Private preview/)).toBeInTheDocument();
        expect(screen.getByText(area.locale === "es" ? "Como aparece en" : "As featured in")).toBeVisible();
        expect(screen.getByText("USA News")).toBeVisible();
        expect(screen.getByText(defaultOffice(area.locale).hours)).toBeInTheDocument();
    });
});
