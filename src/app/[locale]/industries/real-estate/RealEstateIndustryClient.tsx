import { Building, ShieldCheck, Clock, Globe, Scale, Activity } from "lucide-react";
import { IndustryExpertise } from "@/components/industries/IndustriesDesktopExperience";
import { IndustryHero } from "@/components/industries/IndustryHero";
import { IndustryBento } from "@/components/industries/IndustryBento";
import { ComparisonTable } from "@/components/industries/ComparisonTable";
import { FinalBookingCTA } from "@/components/home/FinalBookingCTA";
import { FAQAccordion } from "@/components/ui/FAQAccordion";
import { Link } from "@/i18n/navigation";

const icons = [Building, ShieldCheck, Clock, Globe, Scale, Activity];

interface IndustryCopy {
    title: string;
    description: string;
    hero: { name: string; title: string; highlight: string; subtitle: string; topics: string[] };
    topicsHeading: string;
    topics: [string, string][];
    documents: [string, string, string][];
    questionsHeading: string;
    questions: [string, string][];
    related: string;
}

export function getIndustryCopy(locale: string): IndustryCopy {
    if (locale === "es") return {
        title: "Impuestos para inversionistas inmobiliarios | Union National Tax",
        description: "Revise la depreciación de sus propiedades, las pérdidas de alquiler y los requisitos de un intercambio 1031 antes de comprar o vender.",
        hero: {
            name: "Bienes raíces",
            title: "Planificación fiscal para",
            highlight: "inversiones inmobiliarias",
            subtitle: "Antes de comprar o vender una propiedad, revise cómo la depreciación, los ingresos de alquiler y el momento de la venta pueden afectar sus impuestos.",
            topics: [
                "Qué costos de compra y mejoras conviene documentar.",
                "Cómo influye su participación en el tratamiento de las pérdidas.",
                "Qué plazos debe considerar antes de un intercambio 1031.",
            ],
        },
        topicsHeading: "Decisiones fiscales para cada propiedad",
        topics: [
            ["Depreciación", "Revisamos el valor del terreno, el edificio y las mejoras para identificar qué costos se pueden depreciar."],
            ["Actividad inmobiliaria", "Evaluamos los registros de horas y tareas que respaldan su participación en cada actividad."],
            ["Intercambios 1031", "Antes de la venta, revisamos si la propiedad cumple los requisitos y qué fechas afectan la operación."],
            ["Varios estados", "Identificamos posibles obligaciones de declaración en los estados donde se ubican sus propiedades."],
            ["Titularidad", "Revisamos cómo declara los ingresos y gastos de las propiedades que posee directamente o mediante una entidad."],
            ["Pérdidas de alquiler", "Comprobamos qué límites pueden aplicar y qué pérdidas pendientes debe conservar en sus registros."],
        ],
        documents: [
            ["Depreciación", "Costos de compra y mejoras", "Base fiscal y fechas de puesta en servicio"],
            ["Intercambio 1031", "Fechas de cierre previstas", "Requisitos y plazos"],
            ["Alquileres", "Ingresos, gastos y horas de trabajo", "Tratamiento de las pérdidas"],
            ["Titularidad", "Lista de propietarios y entidades", "Declaraciones que podrían corresponder"],
            ["Próxima compra", "Presupuesto y alquiler previsto", "Efecto en el flujo de efectivo"],
        ],
        questionsHeading: "Preguntas fiscales sobre inversiones inmobiliarias",
        questions: [
            ["¿Qué es la segregación de costos?", "Es un análisis que separa ciertos componentes de una propiedad para determinar si pueden depreciarse en menos tiempo que el edificio. Conviene evaluar el costo del estudio frente al posible beneficio."],
            ["¿Qué implica ser profesional de bienes raíces para el IRS?", "Se aplican requisitos de tiempo y de participación. También hay que evaluar la participación material en la actividad de alquiler antes de determinar cómo tratar una pérdida."],
            ["¿Cuándo debo planificar un intercambio 1031?", "Antes de cerrar la venta. Un intercambio que cumpla los requisitos puede diferir el impuesto sobre la ganancia. Existen plazos estrictos para identificar y adquirir la propiedad de reemplazo."],
            ["¿Cómo se tratan los alquileres de corta estancia?", "La duración media de las estancias, los servicios ofrecidos y su participación pueden cambiar el tratamiento fiscal. Lleve un registro de reservas y tareas."],
            ["¿Tengo que declarar en cada estado donde tengo propiedades?", "Depende de las normas estatales, sus ingresos y su residencia. Revisamos las declaraciones y los posibles créditos por impuestos pagados en otros estados."],
            ["¿Puedo deducir los honorarios de asesoría fiscal?", "El tratamiento depende del servicio y de su relación con la actividad de alquiler. Separe los servicios personales de los relacionados con sus propiedades."],
        ],
        related: "Conozca nuestros servicios de planificación fiscal",
    };
    return {
        title: "Tax Planning for Real Estate Investors | Union National Tax",
        description: "Review property depreciation, rental losses and 1031 exchange requirements with Union National Tax before buying or selling investment real estate.",
        hero: {
            name: "Real estate",
            title: "Tax planning for",
            highlight: "real estate investors",
            subtitle: "Before buying or selling a property, see how depreciation, rental income and the timing of a sale could affect your taxes.",
            topics: [
                "Which purchase and improvement costs to document.",
                "How your involvement affects the treatment of rental losses.",
                "Which deadlines matter before a 1031 exchange.",
            ],
        },
        topicsHeading: "Tax decisions for each property",
        topics: [
            ["Depreciation", "We review land, building and improvement costs to identify which costs can be depreciated."],
            ["Real estate activities", "We examine time and activity records that document your involvement in each property."],
            ["1031 exchanges", "Before closing, we review property eligibility and the deadlines that could affect your sale."],
            ["Multiple states", "We identify potential filing requirements in the states where your properties are located."],
            ["Ownership", "We review how you report income and expenses for properties held directly or through an entity."],
            ["Rental losses", "We check which limits may apply and which suspended losses to track for future years."],
        ],
        documents: [
            ["Depreciation", "Purchase and improvement costs", "Tax basis and dates placed in service"],
            ["1031 exchange", "Planned closing dates", "Eligibility and deadlines"],
            ["Rentals", "Income, expenses and hours worked", "Treatment of rental losses"],
            ["Ownership", "List of owners and entities", "Potential filing requirements"],
            ["Next purchase", "Budget and expected rent", "Cash flow impact"],
        ],
        questionsHeading: "Real estate investor tax questions",
        questions: [
            ["What is cost segregation?", "A study separates certain property components to determine whether they can be depreciated over a shorter period than the building. Weigh the cost of the study against the potential benefit."],
            ["What does real estate professional status mean for tax purposes?", "Time and participation tests apply. Material participation in the rental activity also matters when determining how to treat a loss."],
            ["When should I plan a 1031 exchange?", "Before closing the sale. A qualifying exchange can defer tax on gains. Strict deadlines apply to identifying and acquiring replacement property."],
            ["How are short-term rentals treated?", "Average stay length, services offered and your involvement can affect the tax treatment. Keep records of bookings and work performed."],
            ["Must I file in every state where I own property?", "State rules, income and residency all matter. We review filing obligations and potential credits for taxes paid to other states."],
            ["Can I deduct tax advisory fees?", "The treatment depends on the service and how it relates to your rental activity. Separate personal services from property-related fees."],
        ],
        related: "Explore our tax planning services",
    };
}

export default function RealEstateIndustryClient({ locale }: { locale: string }) {
    const copy = getIndustryCopy(locale);
    return (
        <div className="bg-white">
            <IndustryHero industry="real-estate" locale={locale} {...copy.hero} />
            <IndustryExpertise industryId="real-estate" />
            <IndustryBento title={copy.topicsHeading} items={copy.topics.map(([title, description], index) => ({
                title, description, icon: icons[index],
            }))} />
            <ComparisonTable locale={locale} rows={copy.documents} />
            <div className="bg-brand-950 px-5 py-8 text-center">
                <Link href="/tax-planning" className="inline-flex min-h-12 items-center font-bold text-gold-400 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                    {copy.related}
                </Link>
            </div>
            <FAQAccordion className="bg-slate-50" title={copy.questionsHeading}
                items={copy.questions.map(([question, answer]) => ({ question, answer }))} />
            <div className="homepage-rhythm"><FinalBookingCTA id="service-next-step" placement="real_estate_final_cta" /></div>
        </div>
    );
}
