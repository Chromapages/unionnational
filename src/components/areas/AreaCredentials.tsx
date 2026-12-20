import Image from "next/image";
import { Star } from "lucide-react";
import { ServicePageContainer } from "@/components/services/ServicePageContainer";
import { previewAreas } from "@/sanity/lib/serviceAreas";
import type { Area } from "@/lib/areas";

const portrait = "https://cdn.sanity.io/images/22h4uolq/production/a04e33f12a0fd8501f28fb23bde721e2fb2ca494-384x558.avif";
const reviews = "https://www.google.com/maps/search/?api=1&query=Union+National+Tax+Orem&query_place_id=ChIJ2-O-k5KaTYcRGjTyVDLXczw";
const award = "https://evergreenawards.com/awards/union-national-tax-best-tax-planning-firm-for-construction-restaurant-businesses-in-the-united-states-of-2025";

function Laurel({ right = false }: { right?: boolean }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 36 124" fill="currentColor" className={`w-7 shrink-0 text-gold-400 sm:w-9 ${right ? "-scale-x-100" : ""}`}>
            <path d="M33 119 Q-6 65 27 10" fill="none" stroke="currentColor" strokeWidth="1.5" />
            {[27, 41, 55, 69, 83, 97, 111].map(y => (
                <g key={y} transform={`translate(${10 + (y - 61) ** 2 / 150} ${y}) rotate(${(61 - y) * 0.7})`}>
                    <path d="M0 0 Q-10 -4 -9 -16 Q0 -11 0 0 M0 0 Q1 -10 10 -14 Q8 -3 0 0" />
                </g>
            ))}
            <path d="M21 21 Q20 8 33 2 Q32 13 21 21" />
        </svg>
    );
}

export function AreaCredentials({ locale }: { locale: Area["locale"] }) {
    const es = locale === "es";
    return (
        <section className="border-b border-brand-100 bg-brand-50 text-brand-900" aria-labelledby="area-founder">
            <ServicePageContainer className="grid items-center gap-7 py-10 sm:py-14 lg:grid-cols-[1.6fr_1fr]">
                <div className="grid items-center gap-5 sm:grid-cols-[9rem_1fr] md:gap-7">
                    <Image unoptimized src={portrait} alt="Jason Astwood" width={384} height={558}
                        className="aspect-[4/5] w-28 rounded-2xl bg-white object-cover object-top sm:w-36" />
                    <div>
                        <h2 id="area-founder" className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                            {es ? "Conoce a Jason Astwood, EA" : "Meet Jason Astwood, EA"}
                        </h2>
                        <p className="mt-1 font-semibold">{es ? "Fundador y agente inscrito ante el IRS" : "Founder and Enrolled Agent"}</p>
                        <p className="mt-3 max-w-xl leading-relaxed text-slate-700">
                            {es ? "Jason ayuda a contratistas y dueños de restaurantes a planificar sus impuestos y prever cuánto dinero necesitarán cada trimestre."
                                : "Jason helps contractors and restaurant owners plan for taxes and estimate how much cash to set aside each quarter."}
                        </p>
                        <a href={reviews} className="mt-2 inline-flex min-h-11 flex-wrap items-center gap-x-2 rounded font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
                            <Star aria-hidden="true" className="size-5 fill-gold-400 text-gold-700" />
                            {es ? "Google · 5,0 de 5 · 107 reseñas" : "Google · 5.0 out of 5 · 107 reviews"}
                        </a>
                        <p className="text-sm text-slate-600">
                            {es ? "Datos de diciembre de 2026 según Union National Tax." : "Reported by Union National Tax in December 2026."}
                        </p>
                    </div>
                </div>
                <a href={award} className="group flex items-center justify-center gap-2 rounded-2xl bg-brand-900 px-3 py-6 text-center text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-900">
                    <Laurel />
                    <span className="max-w-72">
                        <span className="text-xs font-bold uppercase tracking-widest text-gold-300">Evergreen Awards</span>
                        <span className="mt-2 block text-balance font-heading text-lg font-bold leading-snug group-hover:underline">
                            {es ? "Mejor firma de planificación fiscal para empresas de construcción y restaurantes de Estados Unidos"
                                : "Best Tax Planning Firm for Construction & Restaurant Businesses in the United States"}{" "}
                            <span className="mt-2 block text-2xl text-gold-300">2025</span>
                        </span>
                    </span>
                    <Laurel right />
                </a>
                {/* Awaiting documentation of direct media coverage. */}
                {process.env.NODE_ENV !== "production" && previewAreas && <p className="flex flex-wrap items-baseline gap-x-6 gap-y-2 border-t border-brand-100 pt-5 lg:col-span-2">
                    <span className="text-sm text-slate-700">{es ? "Como aparece en" : "As featured in"}</span>
                    {["ABC", "Fox News", "NBC", "CBS", "USA News"].map(name => (
                        <span key={name} className="font-heading text-lg font-bold">{name}</span>
                    ))}
                </p>}
            </ServicePageContainer>
        </section>
    );
}
