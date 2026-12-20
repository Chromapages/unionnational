import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { ServiceHero } from "@/components/services/ServiceHero";
import { ServicePageContainer } from "@/components/services/ServicePageContainer";
import { Button } from "@/components/ui/Button";
import { FAQAccordion } from "@/components/ui/FAQAccordion";
import type { Office } from "@/lib/office";
import { areaPath, directoryPath, type Area } from "@/lib/areas";
import { BOOKING_ROUTE } from "@/lib/booking";
import { AreaCredentials } from "./AreaCredentials";
import { ServiceAreaMap } from "./ServiceAreaMap";

const services = [
    ["tax-planning", "Tax planning for small business owners", "Planificación fiscal", "Estimate quarterly payments before they come due.", "Calcula tus pagos trimestrales antes de que venzan."],
    ["strategic-bookkeeping", "Small business bookkeeping", "Contabilidad para pequeños negocios", "Keep income and expenses up to date.", "Mantén al día tus ingresos y gastos."],
    ["fractional-cfo", "Fractional CFO", "Dirección financiera externa", "Forecast cash flow and compare budgets.", "Proyecta el flujo de efectivo y compara presupuestos."],
    ["tax-preparation-and-filing", "Tax preparation and filing", "Preparación y presentación de impuestos", "Get your records ready to file.", "Organiza tus documentos para presentar tu declaración."],
];

const heading = "font-heading text-2xl font-bold tracking-tight text-brand-900 sm:text-3xl";
const textLink = "inline-flex min-h-11 items-center font-semibold text-brand-500 underline decoration-gold-600 underline-offset-4 hover:decoration-brand-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900";

function AreaLinks({ areas }: { areas: Area[] }) {
    return (
        <ul className="flex flex-wrap gap-x-6">
            {areas.map(area => (
                <li key={area.key}>
                    <Link className={textLink} href={areaPath(area)}>{area.name}</Link>
                </li>
            ))}
        </ul>
    );
}

export function AreaDirectory({ locale, areas, office }: { locale: Area["locale"]; areas: Area[]; office: Office }) {
    const es = locale === "es";
    const counties = new Map<string, Area[]>();
    for (const area of areas) {
        const group = counties.get(area.county) ?? [];
        group.push(area);
        counties.set(area.county, group);
    }
    return (
        <>
            <section className="bg-brand-500 py-12 text-white sm:py-16">
                <ServicePageContainer>
                    <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-6xl">
                        {es ? "Áreas de servicio en Utah" : "Areas we serve in Utah"}
                    </h1>
                    <p className="mt-5 max-w-2xl text-lg leading-relaxed text-brand-50">
                        {es
                            ? "Desde nuestra única oficina en Orem, ayudamos a dueños de negocios en Utah. Elige tu ciudad o condado para conocer los servicios fiscales disponibles."
                            : "We help Utah business owners from our only office in Orem. Choose your county or city to explore tax services for your business."}
                    </p>
                </ServicePageContainer>
            </section>
            <ServicePageContainer className="grid items-start gap-6 py-8 lg:grid-cols-[minmax(0,2fr)_3fr]">
                <ServiceAreaMap locale={locale} counties={[...counties.keys()]} />
                <div className="lg:col-end-3">
                    {Array.from(counties, ([county, members], index) => (
                        <section key={county} id={`county-${index}`} tabIndex={-1}
                            className="scroll-mt-32 rounded-xl p-5 target:bg-gold-50 target:ring-2 target:ring-gold-600">
                            <h2 className={heading}>{county}</h2>
                            <AreaLinks areas={members} />
                        </section>
                    ))}
                    <section id="orem-office" tabIndex={-1} className="scroll-mt-32 rounded-xl bg-brand-50 p-5 target:ring-2 target:ring-gold-600">
                        <h2 className={heading}>{es ? "Nuestra única oficina está en Orem" : "Our only office is in Orem"}</h2>
                        <address className="mt-3 not-italic">{office.address}</address>
                        <p>{office.hours}</p>
                        <a className={textLink} href={office.phoneHref}>{office.phone}</a>
                    </section>
                </div>
            </ServicePageContainer>
        </>
    );
}

export function AreaDetail({ area, areas, office }: { area: Area; areas: Area[]; office: Office }) {
    const es = area.locale === "es";
    const book = es ? "Reserva una llamada de estrategia" : "Book a strategy call";
    const nearby = areas.filter(other => other.key !== area.key && area.nearby.includes(other.key));
    return (
        <>
            <ServiceHero
                id="area"
                eyebrow={area.name}
                headline={area.heading}
                subheadline={area.intro}
                primaryCta={{ href: BOOKING_ROUTE, label: book }}
                primaryCtaId="area-book"
                reviewItems={[]}
                reviewSummary={{ title: area.localHeading, detail: area.localText }}
            />
            <AreaCredentials locale={area.locale} />
            <ServicePageContainer className="py-12 sm:py-16">
                <h2 className={heading}>{es ? `Servicios de impuestos en ${area.kind === "county" ? "el " : ""}${area.name}, Utah` : `Tax services in ${area.name}, Utah`}</h2>
                <p className="mt-3 max-w-2xl leading-relaxed text-slate-700">
                    {es ? "¿Dónde encuentro ayuda con la preparación de impuestos cerca de mí? En nuestra oficina de Orem puedes hablar con un contador en español y revisar las cuentas de tu negocio."
                        : "Not sure where to start? A small business tax accountant can review your records with you and help you plan for your next tax payment."}
                </p>
                <ul className="mt-6 grid gap-4 md:grid-cols-2">
                    {services.map(([path, enLabel, esLabel, enText, esText]) => (
                        <li key={path}>
                            <Link href={`/${area.locale}/${path}`} className="flex h-full items-center justify-between gap-4 rounded-xl border border-brand-100 p-4 sm:p-6 text-brand-900 hover:border-gold-600 hover:bg-gold-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900">
                                <span>
                                    <span className="block font-heading text-xl font-bold">{es ? esLabel : enLabel}</span>
                                    <span className="mt-1 block text-slate-700">{es ? esText : enText}</span>
                                </span>
                                <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-gold-700" />
                            </Link>
                        </li>
                    ))}
                </ul>
                {(area.industry || area.resource) && (
                    <div className="mt-5 flex flex-wrap gap-x-6">
                        {area.industry && <Link href={`/${area.locale}${area.industry.path}`} className={textLink}>{area.industry.label}</Link>}
                        {area.resource && <a href={area.resource.url} className={textLink}>{area.resource.label}</a>}
                    </div>
                )}
                {area.cities.length > 0 && (
                    <section className="mt-10">
                        <h2 className={heading}>{es ? "Ciudades que atendemos" : "Cities we serve"}</h2>
                        <p className="mt-3 leading-relaxed text-slate-700">{area.cities.join(", ")}</p>
                    </section>
                )}
            </ServicePageContainer>
            <FAQAccordion className="bg-slate-50" title={es ? "Preguntas frecuentes" : "Frequently asked questions"} items={area.faqs} />
            <ServicePageContainer className="space-y-6 py-10">
                {nearby.length > 0 && (
                    <section>
                        <h2 className={heading}>{es ? "Áreas cercanas" : "Nearby areas"}</h2>
                        <AreaLinks areas={nearby} />
                    </section>
                )}
                <Link href={directoryPath(area.locale)} className={textLink}>
                    {es ? "Ver todas las áreas de servicio" : "View all areas we serve"}
                    <ArrowRight aria-hidden="true" className="ml-2 size-4" />
                </Link>
            </ServicePageContainer>
            <section className="bg-brand-500 py-12 text-white">
                <ServicePageContainer className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                    <div>
                        <h2 className="flex items-center gap-2 font-heading text-2xl font-bold">
                            <MapPin aria-hidden="true" className="size-6 shrink-0 text-gold-400" />
                            {es ? "Nuestra única oficina está en Orem" : "Our only office is in Orem"}
                        </h2>
                        <address className="mt-4 not-italic leading-relaxed text-brand-50">
                            Union National Tax<br />
                            {office.address}<br />
                            <a href={office.phoneHref} className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline-2">{office.phone}</a>
                        </address>
                        <p>{office.hours}</p>
                    </div>
                    <Button asChild variant="accent" size="lg" className="focus-visible:outline-gold-300">
                        <Link href={`/${area.locale}${BOOKING_ROUTE}`}>{book}<ArrowRight aria-hidden="true" className="size-5 shrink-0" /></Link>
                    </Button>
                </ServicePageContainer>
            </section>
        </>
    );
}
