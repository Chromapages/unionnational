import { Globe2, Boxes, Search, TrendingUp, CreditCard, Cpu } from "lucide-react";
import { IndustryExpertise } from "@/components/industries/IndustriesDesktopExperience";
import { IndustryHero } from "@/components/industries/IndustryHero";
import { IndustryBento } from "@/components/industries/IndustryBento";
import { ComparisonTable } from "@/components/industries/ComparisonTable";
import { FinalBookingCTA } from "@/components/home/FinalBookingCTA";
import { FAQAccordion } from "@/components/ui/FAQAccordion";
import { Link } from "@/i18n/navigation";

const icons = [Globe2, Boxes, Search, TrendingUp, CreditCard, Cpu];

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
        title: "Impuestos para tiendas en línea | Union National Tax",
        description: "Revise el impuesto sobre las ventas por estado, concilie los pagos de Amazon y Shopify y calcule cuánto gana por pedido después de comisiones y envíos.",
        hero: {
            name: "Comercio electrónico",
            title: "Impuestos para",
            highlight: "tiendas en línea",
            subtitle: "¿Sus ventas crecen pero le queda menos efectivo? Revisamos sus depósitos, costos de inventario y obligaciones fiscales en cada estado donde vende.",
            topics: [
                "Cuándo podría tener que cobrar impuestos sobre las ventas.",
                "Por qué los depósitos de Amazon o Shopify difieren de las ventas.",
                "Cuánto queda de cada pedido después de comisiones y envíos.",
            ],
        },
        topicsHeading: "Cómo saber qué gana en cada canal de venta",
        topics: [
            ["Ventas por estado", "Comparamos sus ventas con los umbrales de cada estado y revisamos dónde almacena inventario."],
            ["Valor del inventario", "Revisamos cómo registra el costo de la mercancía y qué método de valoración aplica a su negocio."],
            ["Pagos de las plataformas", "Separamos ventas, devoluciones, impuestos y comisiones para explicar cada depósito bancario."],
            ["Margen por pedido", "Calculamos cuánto queda para cubrir sus gastos fijos después de los costos variables."],
            ["Comisiones y envíos", "Identificamos cuánto paga por almacenamiento, distribución y gestión de pedidos en cada plataforma."],
            ["Publicidad", "Relacionamos el costo de atraer clientes con la ganancia de cada venta para orientar su presupuesto."],
        ],
        documents: [
            ["Impuestos", "Ventas por estado", "Posibles obligaciones de registro y cobro"],
            ["Inventario", "Costos de compra y transporte", "Costo de la mercancía vendida"],
            ["Depósitos", "Informes de pagos", "Diferencias entre las ventas y el banco"],
            ["Rentabilidad", "Gastos por canal", "Margen por producto"],
            ["Venta del negocio", "Estados financieros", "Registros que conviene conciliar antes de vender"],
        ],
        questionsHeading: "Preguntas sobre impuestos en el comercio electrónico",
        questions: [
            ["¿Cuándo debo cobrar impuestos sobre las ventas en otro estado?", "Depende de las reglas de cada estado, su volumen de ventas y su presencia física. También revisamos qué impuestos ya recauda la plataforma por usted."],
            ["¿Cómo afecta el inventario a mis impuestos?", "El método de valoración influye en el costo de la mercancía vendida. Revisamos los métodos permitidos y los requisitos para cambiar de método."],
            ["¿Trabajan con Amazon FBA y Shopify?", "Sí. Comparamos los informes de cada plataforma con sus depósitos, incluidas las devoluciones y las comisiones."],
            ["¿Puedo solicitar un crédito por investigación y desarrollo?", "Depende del trabajo técnico realizado y de los gastos documentados. Desarrollar un producto o una aplicación no garantiza el crédito."],
            ["¿Qué cambia si vendo al extranjero?", "El país de destino, el producto y el canal de venta pueden afectar el IVA, otros impuestos al consumo y los aranceles."],
            ["¿Debo cambiar de sistema contable?", "Primero revisamos si su sistema permite conciliar los pagos y mantener registros de inventario. Después evaluamos si necesita otra herramienta."],
        ],
        related: "Cómo organizar la contabilidad de su tienda",
    };
    return {
        title: "E-commerce Tax Planning & Accounting | Union National Tax",
        description: "Review sales tax obligations by state, reconcile Amazon and Shopify payouts, and see how inventory, shipping and fees affect profit per order.",
        hero: {
            name: "E-commerce",
            title: "Tax planning for",
            highlight: "online stores",
            subtitle: "Growing sales but less cash in the bank? We review your marketplace deposits, inventory costs and sales tax obligations in each state where you sell.",
            topics: [
                "When you may need to collect sales tax in another state.",
                "Why Amazon or Shopify payouts differ from reported sales.",
                "What each order earns after fees and shipping.",
            ],
        },
        topicsHeading: "Understand what each sales channel earns",
        topics: [
            ["Sales tax nexus", "We compare sales with each state’s thresholds and review where your business holds inventory."],
            ["Inventory value", "We check how you record product costs and which valuation methods fit your business."],
            ["Marketplace payouts", "We separate revenue, refunds, sales tax and fees to explain each bank deposit."],
            ["Contribution margin", "We calculate what’s left to cover fixed costs after the variable costs of each order."],
            ["Fees and shipping", "We break down storage, referral and fulfillment fees by platform."],
            ["Advertising costs", "We compare the cost of acquiring a customer with what you earn from each sale."],
        ],
        documents: [
            ["Sales tax", "Sales by state", "Potential registration and collection requirements"],
            ["Inventory", "Purchase and freight costs", "Cost of goods sold"],
            ["Deposits", "Settlement reports", "Differences between sales and bank deposits"],
            ["Profitability", "Costs by channel", "Margin by product"],
            ["Business sale", "Financial statements", "Records to reconcile before a sale"],
        ],
        questionsHeading: "E-commerce tax and accounting questions",
        questions: [
            ["When do I need to collect sales tax in another state?", "That depends on state rules, sales volume and physical presence. We also check which taxes your marketplace already collects for you."],
            ["How does inventory valuation affect my taxes?", "Your valuation method affects the cost of goods sold. We review permitted methods and any requirements for making a change."],
            ["Do you work with Amazon FBA and Shopify?", "Yes. We reconcile marketplace reports with bank deposits, including refunds and fees."],
            ["Could my business qualify for research and development credits?", "Eligibility depends on the technical work performed and documented expenses. Developing a product or app alone does not establish eligibility."],
            ["What changes when I sell internationally?", "The destination country, product and sales channel can affect VAT, GST and import duties."],
            ["Do I have to switch accounting software?", "We first check whether your current software supports payout reconciliation and inventory records, then evaluate whether a change would help."],
        ],
        related: "Explore bookkeeping for your online store",
    };
}

export default function EcommerceIndustryClient({ locale }: { locale: string }) {
    const copy = getIndustryCopy(locale);
    return (
        <div className="bg-white">
            <IndustryHero industry="e-commerce" locale={locale} {...copy.hero} />
            <IndustryExpertise industryId="e-commerce" />
            <IndustryBento title={copy.topicsHeading} items={copy.topics.map(([title, description], index) => ({
                title, description, icon: icons[index],
            }))} />
            <ComparisonTable locale={locale} rows={copy.documents} />
            <div className="bg-brand-950 px-5 py-8 text-center">
                <Link href="/strategic-bookkeeping" className="inline-flex min-h-12 items-center font-bold text-gold-400 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                    {copy.related}
                </Link>
            </div>
            <FAQAccordion className="bg-slate-50" title={copy.questionsHeading}
                items={copy.questions.map(([question, answer]) => ({ question, answer }))} />
            <div className="homepage-rhythm"><FinalBookingCTA id="service-next-step" placement="ecommerce_final_cta" /></div>
        </div>
    );
}
