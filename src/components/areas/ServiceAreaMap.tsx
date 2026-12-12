import type { Area } from "@/lib/areas";

// Simplified Census county outlines (FIPS 49011, 49035, 49049), projected around Orem.
// https://github.com/plotly/datasets/blob/master/geojson-counties-fips.json
const regions = [
    { name: "Davis", x: 110, y: 114, points: "183,148 151,157 135,134 89,169 47,97 102,80 162,83 169,125" },
    { name: "Salt Lake", x: 151, y: 199, points: "152,244 151,246 148,249 140,252 105,241 104,208 96,181 95,180 89,169 135,134 151,157 183,148 201,163 216,207 214,213 209,215" },
    { name: "Utah", x: 190, y: 344, points: "152,244 209,215 206,249 216,265 230,265 239,283 259,283 266,290 275,311 272,339 279,339 301,364 301,374 335,374 342,374 342,395 271,394 201,394 178,395 184,385 173,367 152,375 141,396 123,403 126,376 104,348 110,310 104,296 98,243 105,241 140,252 148,249 151,246" },
];

export function ServiceAreaMap({ locale, counties }: { locale: Area["locale"]; counties: string[] }) {
    const es = locale === "es";
    const labels = regions.map(({ name }) => es ? `Condado de ${name}` : `${name} County`);
    if (!labels.some(label => counties.includes(label))) return null;
    return (
        <figure className="rounded-2xl bg-brand-500 px-5 py-6 text-white">
            <figcaption className="text-center font-heading text-lg font-semibold">
                {es ? "Elige un condado para ver sus páginas" : "Select a county to see its pages"}
            </figcaption>
            <svg role="group" aria-label={es ? "Mapa de áreas de servicio" : "Service area map"}
                viewBox="22 55 346 374" className="mx-auto w-full max-w-sm">
                {regions.map(({ name, points, x, y }, i) => {
                    const index = counties.indexOf(labels[i]);
                    if (index < 0) return <polygon key={name} points={points} className="fill-brand-400/40 stroke-brand-300" />;
                    return (
                        <a key={name} href={`#county-${index}`} aria-label={labels[i]}
                            className="group fill-brand-50 hover:fill-gold-300 focus-visible:fill-gold-300">
                            <polygon points={points} strokeWidth="2" className="stroke-brand-500 group-focus-visible:stroke-white" />
                            <text x={x} y={y} textAnchor="middle" className="fill-brand-900 text-[17px] font-bold">{name}</text>
                        </a>
                    );
                })}
                <a href="#orem-office" aria-label={es ? "Ver la oficina de Orem" : "View the Orem office"}
                    className="group">
                    <rect x="160" y="244" width="178" height="68" rx="12" className="fill-transparent group-focus-visible:stroke-white" strokeWidth="3" />
                    <path d="M192 285 L246 259 H338" className="fill-none stroke-gold-400" strokeWidth="3" />
                    <circle cx="192" cy="285" r="10" strokeWidth="4" className="fill-gold-400 stroke-brand-900 group-hover:fill-white" />
                    <text x="253" y="249" className="fill-gold-300 font-heading text-[23px] font-bold group-hover:underline">Orem</text>
                </a>
            </svg>
            <p className="text-center text-sm text-brand-50">
                {es ? "El punto dorado indica nuestra única oficina." : "The gold dot marks our only office."}
            </p>
        </figure>
    );
}
