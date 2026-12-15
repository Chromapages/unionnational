import type { Metadata } from "next";
import { localizedAlternates } from "@/lib/seo/localizedAlternates";

const campaigns = {
  construction: {
    path: "/industries/construction",
    en: {
      title: "Construction Job Costing and Tax Planning",
      headline: "What does each construction job actually earn?",
      description: "Compare labor, materials and subcontractor costs with your bids. Plan for taxes and cash flow while payments are still coming in.",
      link: "Explore accounting for construction companies",
      faqs: [
        { question: "Where should I start with job costing?", answer: "Pick a completed job and compare the original estimate with actual payroll, materials, subcontractor invoices and overhead. Include approved change orders in the contract total." },
        { question: "Why can cash run short on a profitable job?", answer: "Payroll and supplier bills may come due before progress payments arrive. Review the billing schedule and amounts held back by the customer alongside your upcoming expenses." },
      ],
    },
    es: {
      title: "Costos de obra y planificación fiscal",
      headline: "¿Cuánto gana realmente en cada obra?",
      description: "Compare los costos de mano de obra, materiales y subcontratos con su presupuesto. Planifique sus impuestos y pagos mientras cobra por el avance de la obra.",
      link: "Conozca los servicios contables para constructoras",
      faqs: [
        { question: "¿Cómo empiezo a calcular el costo de una obra?", answer: "Elija una obra terminada y compare el presupuesto con los gastos reales de nómina, materiales, subcontratos y gastos generales. Sume al contrato los cambios que aprobó el cliente." },
        { question: "¿Por qué me falta efectivo si la obra es rentable?", answer: "Tal vez deba pagar la nómina y a los proveedores antes de cobrar por los avances. Compare las fechas de cobro y las retenciones del cliente con los próximos vencimientos." },
      ],
    },
  },
  restaurants: {
    path: "/industries/restaurants",
    en: {
      title: "Restaurant Accounting and Tax Planning",
      headline: "How much of your restaurant’s sales turns into profit?",
      description: "Review food costs, payroll, delivery fees and tax obligations with a team that understands restaurant operations.",
      link: "Explore tax and accounting services for restaurants",
      faqs: [
        { question: "Why do deposits differ from sales reports?", answer: "Card fees, delivery commissions, refunds and payout dates can all affect deposits. Match each payment processor’s settlement report to the corresponding bank deposit." },
        { question: "Which costs should I review first?", answer: "Compare food and labor costs against sales for the same period. Check inventory changes, overtime and delivery fees separately to see what changed." },
      ],
    },
    es: {
      title: "Contabilidad e impuestos para restaurantes",
      headline: "¿Cuánto le queda de las ventas de su restaurante?",
      description: "Revise los costos de alimentos, la nómina, las comisiones por entregas y sus obligaciones fiscales con un equipo que conoce el sector restaurantero.",
      link: "Conozca los servicios fiscales y contables para restaurantes",
      faqs: [
        { question: "¿Por qué los depósitos no coinciden con las ventas?", answer: "Las comisiones por tarjeta y por entrega, los reembolsos y las fechas de pago pueden explicar la diferencia. Compare cada liquidación del procesador de pagos con el depósito bancario correspondiente." },
        { question: "¿Qué costos conviene revisar primero?", answer: "Compare los costos de alimentos y de personal con las ventas del mismo período. Revise por separado los cambios de inventario, las horas extra y las comisiones por entrega." },
      ],
    },
  },
  "real-estate": {
    path: "/industries/real-estate",
    en: {
      title: "Tax Planning Before Selling a Rental Property",
      headline: "Plan for taxes before you sell a rental property",
      description: "Review rental income, improvements and depreciation with a tax adviser before you decide when to sell or reinvest.",
      link: "Explore tax services for real estate investors",
      faqs: [
        { question: "What records help estimate a gain on sale?", answer: "Start with the purchase closing statement, improvement invoices and depreciation schedules. Estimated selling costs and the expected sale price also matter." },
        { question: "Why keep expenses separate by property?", answer: "Separate records help you compare rental income and costs across properties and identify which repairs or improvements belong to each one." },
      ],
    },
    es: {
      title: "Impuestos al vender una propiedad de alquiler",
      headline: "Planifique sus impuestos antes de vender una propiedad de alquiler",
      description: "Revise los ingresos por alquiler, las mejoras y la depreciación con un asesor fiscal antes de decidir cuándo vender o reinvertir.",
      link: "Conozca los servicios fiscales para inversionistas inmobiliarios",
      faqs: [
        { question: "¿Qué documentos ayudan a estimar la ganancia de una venta?", answer: "Reúna el estado de cierre de la compra, las facturas de mejoras y los registros de depreciación. También necesitará una estimación del precio y de los gastos de venta." },
        { question: "¿Por qué separar los gastos de cada propiedad?", answer: "Así podrá comparar los ingresos y costos de cada alquiler e identificar qué reparaciones o mejoras corresponden a cada inmueble." },
      ],
    },
  },
  "tax-resolution": {
    path: "/back-taxes-irs-tax-resolution",
    en: {
      title: "IRS Notices and Tax Debt Resolution",
      headline: "Received an IRS notice? Start with the deadline.",
      description: "Get help understanding an IRS notice, reviewing overdue returns and comparing payment options for your tax situation.",
      link: "Explore help with back taxes and IRS notices",
      faqs: [
        { question: "What should I check on an IRS notice?", answer: "Look for the notice number, tax year, response deadline and action requested. Keep the notice and compare it with your own records before responding." },
        { question: "What if I cannot pay the full balance?", answer: "Ask about payment options and filing requirements. Eligibility depends on your circumstances. Keep any response deadline in mind while you review your options." },
      ],
    },
    es: {
      title: "Avisos del IRS y resolución de deudas fiscales",
      headline: "¿Recibió un aviso del IRS? Revise primero el plazo.",
      description: "Obtenga ayuda para entender un aviso del IRS, revisar declaraciones pendientes y comparar las opciones de pago según su situación fiscal.",
      link: "Consulte los servicios para impuestos atrasados y avisos del IRS",
      faqs: [
        { question: "¿Qué debo revisar en un aviso del IRS?", answer: "Busque el número del aviso, el año fiscal, la fecha límite y lo que se le pide hacer. Guarde el aviso y compárelo con sus registros antes de responder." },
        { question: "¿Qué pasa si no puedo pagar el saldo completo?", answer: "Consulte las opciones de pago y los requisitos de presentación. Su elegibilidad depende de sus circunstancias. Tenga presente la fecha límite para responder mientras revisa sus opciones." },
      ],
    },
  },
};

export type Campaign = keyof typeof campaigns;

export function campaignCopy(industry: Campaign, locale: string) {
  const campaign = campaigns[industry];
  return { ...campaign[locale === "es" ? "es" : "en"], path: campaign.path };
}

export function campaignMetadata(industry: Campaign, locale: string): Metadata {
  const { title, description } = campaignCopy(industry, locale);
  return {
    title: title + " | Union National Tax",
    description,
    alternates: localizedAlternates(locale, "/vsl/" + industry),
  };
}
