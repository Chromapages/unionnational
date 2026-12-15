export type AnalysisSlug = "contractors" | "hospitality" | "real-estate";

type Topic = [icon: string, title: string, description: string];
type Tier = [range: string, savings: string, deductions: string];
type AnalysisCopy = {
    audience: string;
    description: string;
    topics: Topic[];
    tiers: Tier[];
};

export function industryCopy(slug: AnalysisSlug, locale: string): AnalysisCopy {
    const es = locale === "es";
    switch (slug) {
        case "contractors":
            return {
                audience: es ? "contratistas de Utah" : "Utah Contractors",
                description: es
                    ? "Solicita un análisis fiscal gratuito para tu empresa de construcción en Utah. Revisa los costos por obra, los pagos a subcontratistas y las compras de equipo."
                    : "Request a free tax savings analysis for your Utah construction business. Review job costs, subcontractor payments and equipment purchases.",
                topics: es ? [
                    ["Users", "Subcontratistas", "Revisa los pagos por obra y los registros que podrías necesitar para los formularios 1099."],
                    ["Gauge", "Compra de equipo", "Consulta si tu maquinaria cumple los requisitos de la sección 179 y cómo influye la fecha en que empezó a usarse."],
                    ["ShieldCheck", "Ingresos del negocio", "Explora si te corresponde la deducción por ingresos calificados del negocio (QBI) de la sección 199A."],
                    ["TrendingUp", "Costos por obra", "Compara los materiales y la mano de obra de tus proyectos residenciales y comerciales."],
                    ["Landmark", "Cierre del año", "Revisa los pagos estimados de impuestos antes de comprometerte con otra compra."],
                ] : [
                    ["Users", "Subcontractors", "Review payments by job and the records you may need for 1099 reporting."],
                    ["Gauge", "Equipment purchases", "Check whether machinery qualifies under Section 179 and how the date it entered service matters."],
                    ["ShieldCheck", "Business income", "Explore whether the Section 199A qualified business income (QBI) deduction applies."],
                    ["TrendingUp", "Job costs", "Compare materials and labor across residential and commercial jobs."],
                    ["Landmark", "Year-end planning", "Review estimated tax payments before committing to another purchase."],
                ],
                tiers: [
                    ["$500K – $1M", "$8,000–$25,000", es ? "Costos por obra y equipo" : "Job costs and equipment"],
                    ["$1M – $3M", "$20,000–$50,000", es ? "Deducciones y requisitos del QBI" : "Deductions and QBI eligibility"],
                    ["$3M+", "$40,000–$80,000+", es ? "Estructura del negocio y créditos" : "Business structure and credits"],
                ],
            };
        case "hospitality":
            return {
                audience: es ? "restaurantes y hoteles de Utah" : "Utah Restaurants and Hotels",
                description: es
                    ? "Solicita un análisis fiscal gratuito para tu restaurante u hotel en Utah. Revisa las propinas, los impuestos sobre la nómina y las mejoras del local."
                    : "Request a free tax savings analysis for your Utah restaurant or hotel. Review tips, payroll taxes and improvements to your property.",
                topics: es ? [
                    ["ReceiptText", "Crédito por propinas", "Consulta si el negocio puede reclamar un crédito por impuestos FICA que pagó sobre propinas de empleados."],
                    ["Building2", "Mejoras del local", "Distingue las reparaciones habituales de las inversiones que podrían depreciarse con el tiempo."],
                    ["Users", "Nómina", "Compara los reportes de propinas con la nómina cuando cambian los turnos y el personal."],
                    ["Utensils", "Inventario", "Revisa las compras, las existencias y las mermas para calcular el costo de los alimentos."],
                    ["Coffee", "Varios locales", "Identifica los gastos de cada local y cómo se reparten los costos compartidos."],
                ] : [
                    ["ReceiptText", "FICA tip credit", "Check whether your business can claim a credit for employer FICA taxes paid on employee tips."],
                    ["Building2", "Property improvements", "Separate routine repairs from investments that may depreciate over time."],
                    ["Users", "Payroll", "Compare tip reports with payroll records as shifts and staffing change."],
                    ["Utensils", "Inventory", "Review purchases, stock on hand and waste to understand food costs."],
                    ["Coffee", "Multiple locations", "Identify expenses by location and how shared costs are allocated."],
                ],
                tiers: [
                    ["$500K – $1.5M", "$10,000–$25,000", es ? "Propinas y nómina" : "Tips and payroll"],
                    ["$1.5M – $5M", "$25,000–$65,000", es ? "Mejoras y depreciación" : "Improvements and depreciation"],
                    ["$5M+", "$75,000–$150,000+", es ? "Costos de varios locales" : "Multi-location costs"],
                ],
            };
        case "real-estate":
            return {
                audience: es ? "inversionistas inmobiliarios de Utah" : "Utah Real Estate Investors",
                description: es
                    ? "Solicita un análisis fiscal gratuito para tus inversiones inmobiliarias en Utah. Revisa la depreciación, las pérdidas por alquiler y los intercambios 1031."
                    : "Request a free tax savings analysis for your Utah real estate investments. Review depreciation, rental losses and 1031 exchanges.",
                topics: es ? [
                    ["Building2", "Segregación de costos", "Revisa si conviene separar componentes de una propiedad para calcular su depreciación."],
                    ["Clock", "Actividad inmobiliaria", "Consulta los requisitos de tiempo y participación para ser profesional inmobiliario a efectos fiscales."],
                    ["Home", "Intercambios 1031", "Antes de una venta, revisa los plazos para identificar y adquirir otra propiedad que cumpla los requisitos."],
                    ["Landmark", "Pérdidas por alquiler", "Identifica cómo podrían limitar las reglas de actividades pasivas las pérdidas deducibles este año."],
                    ["Users", "Estructura de propiedad", "Revisa cómo registras los ingresos y gastos de cada inmueble y quién es titular de cada uno."],
                ] : [
                    ["Building2", "Cost segregation", "Consider whether separating building components makes sense for your depreciation schedule."],
                    ["Clock", "Real estate activity", "Review the time and participation requirements for real estate professional status."],
                    ["Home", "1031 exchanges", "Before selling, review deadlines for identifying and acquiring eligible replacement property."],
                    ["Landmark", "Rental losses", "See how passive activity limits may affect the losses you can deduct this year."],
                    ["Users", "Ownership structure", "Review who owns each property and how income and expenses are recorded."],
                ],
                tiers: [
                    ["$500K – $1M", "$12,000–$35,000", es ? "Gastos de alquiler" : "Rental expenses"],
                    ["$1M – $5M", "$30,000–$75,000", es ? "Segregación de costos" : "Cost segregation"],
                    ["$5M+", "$60,000–$150,000+", es ? "Estructura y participación" : "Ownership and participation"],
                ],
            };
    }
}
