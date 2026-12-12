import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AreaLanguage } from "@/components/areas/AreaLanguage";
import { AreaDetail, AreaDirectory } from "@/components/areas/AreaViews";
import { HeaderWrapper } from "@/components/layout/HeaderWrapper";
import { Footer } from "@/components/layout/Footer";
import { JsonLd } from "@/components/seo/JsonLd";
import { areaLanguages, directorySlug, isAreaSlug } from "@/lib/areas";
import { getOffice } from "@/sanity/lib/getOffice";
import { getAreas, previewAreas } from "@/sanity/lib/serviceAreas";

type Props = { params: Promise<{ locale: string; area: string }> };

async function resolveArea(params: Props["params"]) {
    const { locale, area: slug } = await params;
    if (locale !== "en" && locale !== "es") notFound();
    const directory = slug === directorySlug(locale);
    if (!directory && !isAreaSlug(locale, slug)) notFound();

    const all = await getAreas();
    const areas = all.filter(a => a.locale === locale);
    const area = areas.find(a => a.slug === slug);
    if (!areas.length || (!directory && !area)) notFound();
    return { locale: locale as "en" | "es", areas, area, languages: areaLanguages(all, area?.key) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale, area, languages } = await resolveArea(params);
    const es = locale === "es";
    const title = area?.title ?? (es ? "Áreas de servicio en Utah" : "Areas we serve in Utah");
    const description = area?.description ?? (es
        ? "Encuentra los servicios fiscales para tu negocio en las ciudades y condados que atendemos desde Orem."
        : "Find tax services for your business in the Utah cities and counties we serve from Orem.");
    return {
        title, description,
        openGraph: { title, description, url: languages[locale], type: "website" },
        twitter: { title, description },
        ...(previewAreas ? { robots: { index: false, follow: false } } :
            { alternates: { canonical: languages[locale], languages } }),
    };
}

export default async function AreaPage({ params }: Props) {
    const { locale, areas, area, languages } = await resolveArea(params);
    const office = area ? await getOffice(locale) : null;
    const alternate = languages[locale === "en" ? "es" : "en"];
    return (
        <>
            {area && office && <JsonLd siteSettings={{ areaServed: [area.name] }}
                contactSettings={{ officeAddress: office.officeAddress, contactPhone: office.phoneHref.slice(4), contactEmail: office.email, seo: { metaDescription: area.description } }} />}
            <AreaLanguage alternate={alternate ?? null}><HeaderWrapper /></AreaLanguage>
            <main id="main-content" tabIndex={-1}>
                {previewAreas && <p className="bg-amber-100 px-5 py-3 text-center font-semibold text-brand-900">
                    {locale === "es" ? "Vista previa privada. Texto pendiente de aprobación." : "Private preview. Copy pending approval."}
                </p>}
                {area && office ? <AreaDetail area={area} areas={areas} office={office} /> : <AreaDirectory locale={locale} areas={areas} />}
            </main>
            <Footer />
        </>
    );
}
